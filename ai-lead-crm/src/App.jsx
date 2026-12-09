
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import './App.css'

function App() {
  // ==========================================
  // 1. AUTHENTICATION STATE
  // ==========================================

  // Stores the currently authenticated user session
  const [session, setSession] = useState(null)

  // Login form values
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  // Tracks whether authentication is being checked
  const [authLoading, setAuthLoading] = useState(true)

  // ==========================================
  // 2. CRM STATE
  // ==========================================

  // Stores all leads fetched from Supabase
  const [leads, setLeads] = useState([])

  // General loading state for fetching leads
  const [loading, setLoading] = useState(false)

  // Stores error messages displayed to the user
  const [error, setError] = useState('')

  // Tracks which lead is currently being updated
  const [updatingLeadId, setUpdatingLeadId] = useState(null)

  // Search input
  const [search, setSearch] = useState('')

  // Lead quality filter
  const [qualityFilter, setQualityFilter] = useState('All')

  // Selected lead for detailed view (not implemented in this version)
  const [selectedLead, setSelectedLead] = useState(null)

  const [activities, setActivities] = useState([])
  const [activitiesLoading, setActivitiesLoading] = useState(false)

  // ==========================================
  // 3. NEW LEAD FORM STATE
  // ==========================================

  // Stores the values entered in the Add Lead form
  const [newLead, setNewLead] = useState({
    name: '',
    email: '',
    company: '',
    service_requested: '',
    budget: '',
    message: '',
  })

  const [draggedLeadId, setDraggedLeadId] = useState(null)


  // Tracks whether a new lead is being saved
  const [savingLead, setSavingLead] = useState(false)



  

  

  // ==========================================
  // 4. CHECK AUTHENTICATION
  // ==========================================

  useEffect(() => {
    // Listen for login and logout events
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })

    // Check whether a user is already logged in
    async function checkSession() {
      const { data, error } = await supabase.auth.getSession()

      if (error) {
        setError(error.message)
      } else {
        setSession(data.session)
      }

      setAuthLoading(false)
    }

    checkSession()

    // Remove the listener when the component is destroyed
    return () => {
      subscription.unsubscribe()
    }
  }, [])

  // ==========================================
  // 5. LOGIN FUNCTION
  // ==========================================

  async function handleLogin(event) {
    event.preventDefault()

    setError('')
    setAuthLoading(true)

    // Ask Supabase to authenticate the user
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setError(error.message)
    }

    setAuthLoading(false)
  }

  // ==========================================
  // 6. LOGOUT FUNCTION
  // ==========================================

  async function handleLogout() {
    setError('')

    const { error } = await supabase.auth.signOut()

    if (error) {
      setError(error.message)
    } else {
      setLeads([])
    }
  }

  // ==========================================
  // 7. FETCH LEADS FROM SUPABASE
  // ==========================================

  
useEffect(() => {
  if (!session) {
    setLeads([])
    return
  }

  // Fetch all leads from Supabase
  async function fetchLeads() {
    setLoading(true)

    const { data, error } = await supabase
      .from('leads')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setError(error.message)
    } else {
      setLeads(data || [])
    }

    setLoading(false)
  }

  // Initial fetch
  fetchLeads()

  // Listen for INSERT, UPDATE and DELETE events
  const channel = supabase
    .channel('leads-realtime')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'leads',
      },
      () => {
        console.log('Lead database changed. Refreshing CRM...')
        fetchLeads()
      }
    )
    .subscribe((status) => {
      console.log('Realtime status:', status)
    })

  // Clean up subscription
  return () => {
    supabase.removeChannel(channel)
  }

}, [session])



useEffect(() => {
  if (!selectedLead) {
    setActivities([])
    return
  }

  const leadId = String(selectedLead.id)

  async function fetchActivities() {
    setActivitiesLoading(true)

    const { data, error } = await supabase
      .from('lead_activities')
      .select('*')
      .eq('lead_id', leadId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Activity fetch error:', error)
      setActivities([])
    } else {
      setActivities(data || [])
    }

    setActivitiesLoading(false)
  }

  // Load existing activities
  fetchActivities()

  // Listen for new activities for this lead
  const channel = supabase
    .channel(`activities-${leadId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'lead_activities',
        filter: `lead_id=eq.${leadId}`,
      },
      () => fetchActivities()
    )
    .subscribe()

  return () => {
    supabase.removeChannel(channel)
  }
}, [selectedLead?.id])


  // ==========================================
  // 8. ADD NEW LEAD
  // ==========================================

  
async function handleAddLead(event) {
  event.preventDefault()

  setSavingLead(true)
  setError('')

  const leadToInsert = {
    name: newLead.name.trim(),
    email: newLead.email.trim(),
    company: newLead.company.trim(),
    service_requested: newLead.service_requested.trim(),
    budget: Number(newLead.budget) || 0,
    message: newLead.message.trim(),
    status: 'New',
  }

  try {
    // Send lead to the existing n8n webhook
    const response = await fetch(
      import.meta.env.VITE_N8N_WEBHOOK_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(leadToInsert),
      }
    )

    if (!response.ok) {
      throw new Error(`Webhook error: ${response.status}`)
    }

    // Refresh leads from Supabase
    const { data, error } = await supabase
      .from('leads')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw error

    setLeads(data || [])

    // Record lead creation in activity history
    const createdLead = data?.find(
      lead => lead.email === leadToInsert.email
    )

    if (createdLead) {
      await supabase.from('lead_activities').insert({
        lead_id: String(createdLead.id),
        event_type: 'created',
        description: 'Lead created through CRM',
      })
    }

    // Reset form
    setNewLead({
      name: '',
      email: '',
      company: '',
      service_requested: '',
      budget: '',
      message: '',
    })

  } catch (err) {
    console.error('Lead submission failed:', err)
    setError(err.message || 'Failed to submit lead.')
  } finally {
    setSavingLead(false)
  }
}


  // ==========================================
  // 9. UPDATE LEAD STATUS
  // ==========================================

  async function handleStatusChange(leadId, newStatus) {
    setUpdatingLeadId(leadId)
    setError('')

    try {
      // Find the previous status
      const currentLead = leads.find(lead => lead.id === leadId)
      const oldStatus = currentLead?.status || 'New'

      // Avoid unnecessary updates
      if (oldStatus === newStatus) {
          setUpdatingLeadId(null)
          return
        }

      // Update lead in Supabase
      const { data, error } = await supabase
        .from('leads')
        .update({ status: newStatus })
        .eq('id', leadId)
        .select('id, status')

      if (error) throw error

      if (!data || data.length === 0) {
        throw new Error('No row was updated. Check your RLS policies and lead ID.')
      }

      // Update React state
      setLeads(previousLeads =>
        previousLeads.map(lead =>
          lead.id === leadId
            ? { ...lead, status: data[0].status }
            : lead
        )
      )

      // Record the status change
      const { error: activityError } = await supabase
        .from('lead_activities')
        .insert({
          lead_id: String(leadId),
          event_type: 'status_changed',
          description: `Status changed from ${oldStatus} to ${newStatus}`,
        })

      if (activityError) {
        console.error('Activity logging failed:', activityError)
        setError('Status updated, but activity logging failed: ' + activityError.message)
      }

      // Refresh selected lead details if modal is open
      setSelectedLead(previous =>
        previous?.id === leadId
          ? { ...previous, status: newStatus }
          : previous
      )

    } catch (err) {
      setError(err.message || 'Failed to update lead status.')
    } finally {
      setUpdatingLeadId(null)
    }
    }

    function handleDragStart(leadId) {
    setDraggedLeadId(leadId)
  }

  async function handleDrop(newStatus) {
    if (!draggedLeadId) return

    const leadId = draggedLeadId

    setDraggedLeadId(null)

    await handleStatusChange(leadId, newStatus)
  }

  // ==========================================
  // 10. DASHBOARD STATISTICS
  // ==========================================

  // Count leads marked as Hot
  const hotLeads = leads.filter(
    lead => lead.lead_quality?.toLowerCase() === 'hot'
  ).length

  // Calculate the total budget of all leads
  const totalBudget = leads.reduce(
    (total, lead) => total + (Number(lead.budget) || 0),
    0
  )

  // Export all leads to a CSV file that opens in Excel
  function handleExportCSV() {
    if (leads.length === 0) {
      setError('There are no leads to export.')
      return
    }

    const columns = [
      'name',
      'email',
      'company',
      'service_requested',
      'budget',
      'lead_score',
      'lead_quality',
      'status',
      'ai_analysis',
      'created_at',
    ]

    const escapeCSV = value => {
      const text = String(value ?? '')
      return `"${text.replace(/"/g, '""')}"`
    }

    const csvContent = [
      columns.join(','),
      ...leads.map(lead =>
        columns.map(column => escapeCSV(lead[column])).join(',')
      ),
    ].join('\r\n')

    const blob = new Blob(
      ['\uFEFF' + csvContent],
      { type: 'text/csv;charset=utf-8;' }
    )

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'AI-Lead-CRM-Export.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  // Pipeline statistics
  const newLeads = leads.filter(lead => lead.status === 'New').length
  const contactedLeads = leads.filter(lead => lead.status === 'Contacted').length
  const qualifiedLeads = leads.filter(lead => lead.status === 'Qualified').length
  const convertedLeads = leads.filter(lead => lead.status === 'Converted').length

  const conversionRate = leads.length
    ? ((convertedLeads / leads.length) * 100).toFixed(1)
    : '0.0'

  // ==========================================
  // 11. SEARCH AND FILTER
  // ==========================================

  // Filter leads based on search text and quality
  const filteredLeads = leads.filter(lead => {
    const searchText = search.toLowerCase()

    // Search by name, company or email
    const matchesSearch =
      (lead.name || '').toLowerCase().includes(searchText) ||
      (lead.company || '').toLowerCase().includes(searchText) ||
      (lead.email || '').toLowerCase().includes(searchText)

    // Check the selected quality filter
    const matchesQuality =
      qualityFilter === 'All' ||
      lead.lead_quality === qualityFilter

    return matchesSearch && matchesQuality
  })

  // ==========================================
  // 12. LOGIN PAGE
  // ==========================================

  // Show a loading message while checking the session
  if (authLoading) {
    return <div className="app-container">Checking authentication...</div>
  }

  // If no session exists, display the login form
  if (!session) {
    return (
      <div className="login-container">
        <div className="login-card">
          <h1>AI Lead CRM</h1>
          <p>Sign in to manage your leads.</p>

          {error && <p className="error-message">{error}</p>}

          <form onSubmit={handleLogin}>
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={event => setEmail(event.target.value)}
              required
            />

            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              required
            />

            <button type="submit" disabled={authLoading}>
              {authLoading ? 'Signing in...' : 'Login'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  // ==========================================
  // 13. MAIN CRM DASHBOARD
  // ==========================================

  return (
    <div className="app-container">

      {/* HEADER */}
      <header className="dashboard-header">
        <div>
          <h1>AI Lead CRM</h1>
          <p>Manage and track your business leads.</p>
        </div>

        <div className="user-section">
          <span>{session.user.email}</span>

          <button onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {/* ADD NEW LEAD FORM */}
      <section className="form-section">
        <h2>Add New Lead</h2>

        <form onSubmit={handleAddLead} className="lead-form">

          <input
            type="text"
            placeholder="Full name"
            value={newLead.name}
            onChange={event =>
              setNewLead({ ...newLead, name: event.target.value })
            }
            required
          />

          <input
            type="email"
            placeholder="Email address"
            value={newLead.email}
            onChange={event =>
              setNewLead({ ...newLead, email: event.target.value })
            }
            required
          />

          <input
            type="text"
            placeholder="Company"
            value={newLead.company}
            onChange={event =>
              setNewLead({ ...newLead, company: event.target.value })
            }
          />

          <input
            type="text"
            placeholder="Service requested"
            value={newLead.service_requested}
            onChange={event =>
              setNewLead({
                ...newLead,
                service_requested: event.target.value,
              })
            }
          />

          <input
            type="number"
            placeholder="Budget"
            min="0"
            value={newLead.budget}
            onChange={event =>
              setNewLead({ ...newLead, budget: event.target.value })
            }
          />

          <textarea
            placeholder="Lead message"
            value={newLead.message}
            onChange={event =>
              setNewLead({ ...newLead, message: event.target.value })
            }
          />

          <button type="submit" disabled={savingLead}>
            {savingLead ? 'Saving...' : 'Add Lead'}
          </button>
        </form>
      </section>

      {/* DASHBOARD STATISTICS */}
      <section className="stats-container">

        <div className="stat-card">
          <h3>Total Leads</h3>
          <p>{leads.length}</p>
        </div>

        <div className="stat-card">
          <h3>New Leads</h3>
          <p>{newLeads}</p>
        </div>

        <div className="stat-card">
          <h3>Contacted</h3>
          <p>{contactedLeads}</p>
        </div>

        <div className="stat-card">
          <h3>Qualified</h3>
          <p>{qualifiedLeads}</p>
        </div>

        <div className="stat-card">
          <h3>Converted</h3>
          <p>{convertedLeads}</p>
        </div>

        <div className="stat-card">
          <h3>Conversion Rate</h3>
          <p>{conversionRate}%</p>
        </div>

        <div className="stat-card">
          <h3>Hot Leads</h3>
          <p>{hotLeads}</p>
        </div>

        <div className="stat-card">
          <h3>Total Budget</h3>
          <p>{totalBudget.toLocaleString()}</p>
        </div>

      </section>

      {/* SEARCH AND QUALITY FILTER */}
      <section className="filters-section">

        <input
          type="text"
          placeholder="Search by name, company or email..."
          value={search}
          onChange={event => setSearch(event.target.value)}
        />

        <select
          value={qualityFilter}
          onChange={event => setQualityFilter(event.target.value)}
        >
          <option value="All">All qualities</option>
          <option value="Hot">Hot</option>
          <option value="Warm">Warm</option>
          <option value="Cold">Cold</option>
        </select>

      </section>

      {/* Kanban Board */}
      <section className="kanban-section">
      <div className="kanban-header">
        <h2>Sales Pipeline</h2>
        <p>Drag and drop leads to update their status.</p>
      </div>

      <div className="kanban-board">
        {['New', 'Contacted', 'Qualified', 'Converted','Lost'].map(status => {
          const columnLeads = filteredLeads.filter(
            lead => lead.status === status
          )

          return (
            <div
              key={status}
              className="kanban-column"
              onDragOver={event => event.preventDefault()}
              onDrop={() => handleDrop(status)}
            >
              <div className="kanban-column-header">
                <h3>{status}</h3>
                <span>{columnLeads.length}</span>
              </div>

              <div className="kanban-cards">
                {columnLeads.map(lead => (
                  <div
                    key={lead.id}
                    className="kanban-card"
                    draggable
                    onDragStart={() => handleDragStart(lead.id)}
                    onDragEnd={() => setDraggedLeadId(null)}
                    onClick={() => setSelectedLead(lead)}
                  >
                    <h4>{lead.name}</h4>
                    <p>{lead.company || 'No company'}</p>

                    <div className="kanban-card-footer">
                      <span>
                        {lead.lead_quality || 'Not analyzed'}
                      </span>

                      <strong>
                        {lead.lead_score ?? '—'}
                      </strong>
                    </div>
                  </div>
                ))}

                {columnLeads.length === 0 && (
                  <p className="kanban-empty">
                    Drop leads here
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>

      {/* LEADS TABLE */}
      <section className="leads-section">
        <div className="leads-header">
          <h2>All Leads</h2>
          <button onClick={handleExportCSV}>
            Export CSV
          </button>
        </div>

        {loading ? (
          <p>Loading leads...</p>
        ) : filteredLeads.length === 0 ? (
          <p>No leads found.</p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Company</th>
                  <th>Email</th>
                  <th>Service</th>
                  <th>Budget</th>
                  <th>AI Score</th>
                  <th>Quality</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredLeads.map(lead => (
                  <tr key={lead.id}>
                    <td>{lead.name || '-'}</td>
                    <td>{lead.company || '-'}</td>
                    <td>{lead.email || '-'}</td>
                    <td>{lead.service_requested || '-'}</td>

                    <td>
                      {Number(lead.budget || 0).toLocaleString()}
                    </td>

                    <td>
                      {lead.lead_score ?? '-'}
                    </td>

                    <td>
                      {lead.lead_quality || '-'}
                    </td>

                    <td>
                      <select
                        value={lead.status || 'New'}
                        disabled={updatingLeadId === lead.id}
                        onChange={event =>
                          handleStatusChange(lead.id, event.target.value)
                        }
                      >
                        <option value="New">New</option>
                        <option value="Contacted">Contacted</option>
                        <option value="Qualified">Qualified</option>
                        <option value="Converted">Converted</option>
                        <option value="Lost">Lost</option>
                      </select>

                      {updatingLeadId === lead.id && (
                        <small> Updating...</small>
                      )}
                    </td>
                    <td>
                      <button
                        onClick={() => setSelectedLead(lead)}
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      
      </section>


        {/* LEAD DETAILS MODAL */}
        {selectedLead && (
          <div className="modal-overlay">
            <div className="lead-modal">

              <div className="modal-header">
                <h2>Lead Details</h2>

                <button onClick={() => setSelectedLead(null)}>
                  ✕
                </button>
              </div>

              <div className="modal-content">

                <h3>{selectedLead.name}</h3>

                <p>
                  <strong>Email:</strong> {selectedLead.email || '-'}
                </p>

                <p>
                  <strong>Company:</strong> {selectedLead.company || '-'}
                </p>

                <p>
                  <strong>Service:</strong> {selectedLead.service_requested || '-'}
                </p>

                <p>
                  <strong>Budget:</strong>{' '}
                  {Number(selectedLead.budget || 0).toLocaleString()}
                </p>

                <p>
                  <strong>Status:</strong> {selectedLead.status || 'New'}
                </p>

                <hr />

                <h3>AI Evaluation</h3>

                <p>
                  <strong>AI Score:</strong>{' '}
                  {selectedLead.lead_score ?? 'Not analyzed yet'}
                </p>

                <p>
                  <strong>Lead Quality:</strong>{' '}
                  {selectedLead.lead_quality || 'Pending'}
                </p>

                <div className="ai-analysis">
                  <h4>Why did AI give this score?</h4>

                  <p>
                    {selectedLead.ai_analysis ||
                      'AI analysis is not available yet.'}
                  </p>
                </div>

                <hr />


                <div className="activity-section">
                  <h3>Activity Timeline</h3>

                  {activitiesLoading ? (
                    <p>Loading activities...</p>
                  ) : activities.length === 0 ? (
                    <p>No activity recorded yet.</p>
                  ) : (
                    <div className="activity-timeline">
                      {activities.map(activity => (
                        <div className="activity-item" key={activity.id}>
                          <div className="activity-dot"></div>

                          <div className="activity-details">
                            <strong>
                              {activity.event_type.replaceAll('_', ' ')}
                            </strong>

                            <p>{activity.description}</p>

                            <small>
                              {new Date(activity.created_at).toLocaleString()}
                            </small>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                
                <hr/>


                <h3>Lead Message</h3>

                <p>{selectedLead.message || 'No message provided.'}</p>

              </div>

              <div className="modal-footer">
                <button onClick={() => setSelectedLead(null)}>
                  Close
                </button>
              </div>

            </div>
          </div>
        )}


    </div>
  )
}

export default App
