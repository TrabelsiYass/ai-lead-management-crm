# AI Lead Management CRM

An AI-powered Lead Management System that helps manage sales leads, automate lead qualification, generate AI-driven insights, and receive real-time notifications.

Built with **React, Supabase, n8n, Gemini AI, and Telegram**.

## Overview

AI Lead Management CRM is a full-stack application designed to simplify lead management and improve sales workflows through automation and artificial intelligence.

The platform centralizes lead information, tracks sales pipeline progress, evaluates lead quality, and automates notifications.



## Screenshots

### Main Dashboard
![CRM Dashboard](ScreenShots/Dashbord.png)

### Sales Pipeline
![Kanban Pipeline](ScreenShots/Sales_Pipeline.png)

### AI Lead Analysis
![AI Lead Analysis](ScreenShots/Detailed_lead.png)

### Automation N8N
![Automation N8N](ScreenShots/n8n_automation.png)

### Supabase DataBase 
![Supabase DataBase](ScreenShots/Database_Supabase.png)

#### All the leads with exportation to CSV option 
![All the leads with exportation to CSV option](ScreenShots/All_Leads_and_Exportation.png)


## Features

### Lead Management
- Create and manage leads.
- Store lead information in Supabase.
- Track lead status throughout the sales pipeline.
- Search and filter leads.
- View detailed lead information.

### AI-Powered Lead Analysis
- Analyze leads using Google Gemini AI.
- Generate lead scores and quality classifications.
- Identify lead urgency.
- Generate AI summaries and recommendations.
- Store AI analysis results in Supabase.

### Automation
- Trigger automated workflows using n8n.
- Process new leads through an n8n webhook.
- Automatically analyze leads with Gemini AI.
- Send Telegram notifications.
- Periodically process existing leads.

### Dashboard
- Monitor total leads.
- Track hot leads.
- Calculate total lead budget.
- Monitor pipeline performance.
- Track conversion metrics.

### Sales Pipeline
- Kanban-style lead management.
- Drag-and-drop status updates.
- Track leads through New, Contacted, Qualified, and Converted stages.
- Record lead activities.

### Additional Features
- Supabase authentication.
- Real-time database updates.
- Lead activity timeline.
- CSV export.
- Responsive dashboard interface.

## Technology Stack

| Technology | Purpose |
|---|---|
| React | Frontend |
| Vite | Development and build tooling |
| JavaScript | Application logic |
| CSS | User interface |
| Supabase | Authentication, database, and realtime |
| n8n | Workflow automation |
| Google Gemini AI | Lead analysis and scoring |
| Telegram Bot API | Notifications |
| Vercel | Deployment |
| GitHub | Version control |

## System Architecture

```mermaid
flowchart TD
    A[React CRM Dashboard] --> B[Supabase]
    A --> C[n8n Webhook]
    C --> D[Google Gemini AI]
    D --> E[AI Lead Analysis]
    E --> B
    E --> F[Telegram Notification]
    B --> G[Realtime Updates]
    G --> A
    H[Scheduled n8n Workflow] --> B
    H --> D
```

## Application Workflow

1. A user creates a new lead through the React dashboard.
2. The application sends the lead to an n8n webhook.
3. n8n processes the lead and sends relevant information to Gemini AI.
4. Gemini generates a lead score, quality classification, urgency, summary, and recommendation.
5. The analysis is saved in Supabase.
6. Telegram sends a notification.
7. Supabase Realtime updates the dashboard.

A scheduled n8n workflow can also process existing leads.

## Project Structure

```text
ai-lead-management-crm/
│
├── README.md
│
└── ai-lead-crm/
    ├── public/
    ├── src/
    │   ├── assets/
    │   ├── lib/
    │   │   └── supabase.js
    │   ├── App.jsx
    │   ├── App.css
    │   ├── index.css
    │   └── main.jsx
    ├── .gitignore
    ├── index.html
    ├── package.json
    └── vite.config.js
```

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/TrabelsiYass/ai-lead-management-crm.git
```

### 2. Navigate to the React application

```bash
cd ai-lead-management-crm/ai-lead-crm
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env` file in the `ai-lead-crm` directory.

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_publishable_or_anon_key
VITE_N8N_WEBHOOK_URL=your_n8n_production_webhook_url
```

Use your own Supabase and n8n configuration values.

### 5. Start the development server

```bash
npm run dev
```

### 6. Build for production

```bash
npm run build
```

## Deployment

The frontend is deployed using Vercel.

Recommended Vercel configuration:

- Framework: Vite
- Root Directory: `ai-lead-crm`
- Build Command: `npm run build`
- Output Directory: `dist`
- Install Command: `npm install`

Configure the three environment variables in Vercel before deploying.

## Security

- Environment files are excluded from Git.
- Never expose Gemini API keys in frontend code.
- Never expose Supabase service-role keys in frontend code.
- Use appropriate Supabase Row Level Security policies.
- Keep automation credentials inside n8n.

## Future Improvements

Potential improvements include:

- Advanced lead analytics.
- More configurable AI scoring.
- Lead assignment and team collaboration.
- Automated follow-up scheduling.
- Advanced reporting and performance dashboards.

## Author

**Yassine Trabelsi**

Software Engineering & Information Systems

GitHub: [@TrabelsiYass](https://github.com/TrabelsiYass)

---

*Developed as a full-stack project combining modern web technologies, AI-powered analysis, and workflow automation.*
