# ChartScribe AI

ChartScribe AI is an AI-assisted clinical workflow application built around Epic SMART on FHIR integration. It combines Epic patient context, chart retrieval, agent chat, visit-audio transcription, draft SOAP note generation, and suggested ICD-10/CPT billing codes into a single clinician-facing workflow.

This repository is the sanitized public version of the project for local development, evaluation, and extension.

<p align="center">
  <img src="docs/assets/chartscribe-demo.gif" alt="Animated walkthrough of the ChartScribe AI workflow" />
</p>

## What It Solves Today

- Pulls Epic patient context into one clinician-facing workspace
- Supports chart-grounded AI chat and suggested follow-up questions
- Transcribes visit audio into draft SOAP notes with suggested billing support
- Keeps the current product read-only against Epic, which makes sandbox testing and evaluation simpler

## Path To EHR Write-Back

This codebase is structured so it can be extended later for Epic write-back workflows such as filing finalized notes or discrete clinical data. To enable that in practice, you would typically need:

- Epic app registration with the correct write-enabled APIs and SMART scopes
- A true SMART EHR launch with the workflow context required by the target write API
- Customer-specific Epic build and validation for destinations such as note filing or flowsheet rows
- Non-production testing with the customer environment before any production rollout

## Core AI Functionality

- AI chat grounded in Epic patient context through a Python agent service
- Clinician-facing suggested follow-up questions generated from chart data
- Visit-audio transcription using OpenAI speech-to-text
- Draft SOAP note generation using transcript plus patient context
- Suggested billing codes included as part of the generated note output

## Epic Integration

ChartScribe AI is designed as a SMART on FHIR application for Epic sandbox workflows.

- Launches through Epic OAuth / SMART authorization
- Retrieves patient demographics, conditions, medications, labs, and vitals through FHIR APIs
- Keeps Epic access tokens on the server
- Uses an `HttpOnly` session cookie for browser authentication
- Supports both chart-aware AI workflows and standalone patient search flows

## Getting Started With The Epic Sandbox

If you want to run this project against Epic's public sandbox, use Epic's official developer flow:

1. Create an Epic on FHIR developer account at `https://fhir.epic.com/Developer/`.
2. Create or register an app from Epic's app-management portal at `https://fhir.epic.com/Developer/Apps`.
3. Configure the app for SMART on FHIR with an R4 endpoint and add your local redirect URI, typically `http://localhost:3000/auth/callback`.
4. Request the scopes this project expects, including:
   - `openid`
   - `fhirUser`
   - `offline_access`
   - `user/Patient.read`
   - `user/Patient.search`
   - `user/Condition.read`
   - `user/Observation.read`
   - `user/MedicationRequest.read`
5. Copy the Epic sandbox client ID and client secret into `backend/.env`.

For this codebase, the Epic sandbox values should typically look like this:

```env
EPIC_FHIR_BASE_URL=https://fhir.epic.com/interconnect-fhir-oauth/api/FHIR/R4
EPIC_AUTH_URL=https://fhir.epic.com/interconnect-fhir-oauth/oauth2
EPIC_REDIRECT_URI=http://localhost:3000/auth/callback
```

Epic publishes the sandbox R4 base URL at `https://fhir.epic.com/interconnect-fhir-oauth/api/FHIR/R4/`, and its documentation notes that the OAuth endpoints are derived from the corresponding `/oauth2` base.

### Working With Sandbox Test Data

Epic also publishes example sandbox patient data and SMART launch tooling:

- Use Epic's sandbox test-data documentation to identify available example patients and data patterns.
- Use Epic's SMART testing tools to simulate launches while validating your redirect URI and scope configuration.
- Use Epic's API documentation and Try It tooling to inspect resources before wiring them into the UI.

Important sandbox behavior:

- Epic refreshes the sandbox every Sunday at approximately 8:00 PM Central Time.
- If you later extend the app for write-back testing, sandbox changes can be erased during that refresh.

Useful official Epic links:

- Developer signup and docs: `https://fhir.epic.com/Developer/`
- App registration: `https://fhir.epic.com/Developer/Apps`
- FHIR documentation and sandbox base URLs: `https://fhir.epic.com/documentation?docid=fhir`
- SMART launch testing: `https://fhir.epic.com/Test/Smart`

## How The System Works

1. A user authenticates through Epic SMART on FHIR.
2. The backend stores the Epic token in a server-side session.
3. The frontend retrieves patient context and structured clinical data from backend FHIR endpoints.
4. AI features consume that context in different ways:
   - Suggested questions are generated from patient summary data.
   - Agent chat can answer patient-specific and medical research questions.
   - Voice recordings are transcribed and converted into draft SOAP notes.
   - SOAP generation also requests suggested ICD-10/CPT billing codes.

## Architecture

```text
frontend/       React UI for Epic launch, patient search, chart review, AI chat, and SOAP editing
backend/        Express API for Epic OAuth, session management, FHIR access, and AI orchestration
agent-service/  Python Strands-based medical agent for chat and research workflows
```

## AI Stack

- Epic SMART on FHIR for launch, auth, and patient context
- Express backend for orchestration and protected API access
- AWS Bedrock for chart-grounded question generation and SOAP drafting
- OpenAI for visit-audio transcription
- Strands agent service for multi-tool chat over patient data and medical research

## Security Model

- Epic OAuth tokens stay on the server in an in-memory session store
- The browser authenticates with an `HttpOnly` session cookie
- No committed runtime credentials, session data, or dependency directories belong in the public repo

## Security Notice

This project is a proof of concept and is not production-ready.

- Authentication uses a simple in-memory server-side session store intended for local development and evaluation only
- AI features may send chart, transcript, and audio content to external model providers such as AWS Bedrock and OpenAI
- When the optional agent service is enabled, chat history and tool results may be persisted locally for session memory
- Local `.env` files contain sensitive credentials and must never be committed, shared, or reused as production secrets

Use only sandbox or test data and non-production credentials unless the security, privacy, logging, secret management, and storage model are upgraded appropriately.

## Prerequisites

- Node.js 18+
- npm 9+
- Python 3.10+
- Epic sandbox app credentials
- AWS credentials with Bedrock access
- OpenAI API key

## Environment Setup

Copy the example env files and fill in your own values.

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### Backend env

Required values:

- `CORS_ORIGIN`
- `SESSION_SECRET`
- `EPIC_FHIR_BASE_URL`
- `EPIC_AUTH_URL`
- `EPIC_CLIENT_ID`
- `EPIC_CLIENT_SECRET`
- `EPIC_REDIRECT_URI`
- `AWS_REGION`
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_BEDROCK_MODEL_ID`
- `OPENAI_API_KEY`

Optional values:

- `PORT` defaults to `8000`
- `ENABLE_AGENT_SERVICE` defaults to `false`
- `EPIC_SCOPES` overrides the default Epic scope string

### Frontend env

- `REACT_APP_API_URL`

## Local Development

Install dependencies:

```bash
npm install --prefix backend
npm install --prefix frontend
```

Start the backend:

```bash
npm run dev --prefix backend
```

Start the frontend in a second terminal:

```bash
npm start --prefix frontend
```

The frontend expects the backend API at the `REACT_APP_API_URL` value, typically `http://localhost:8000/api`.

## Agent Chat Service

The Python agent is disabled unless `ENABLE_AGENT_SERVICE=true`.

Install Python dependencies:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r agent-service/requirements.txt
```

When enabled, the backend invokes `agent-service/medical_agent.py` for `/api/ai/agent-chat`.

The chat service is intended for:

- patient-specific questions grounded in Epic FHIR data
- medical research and literature lookup workflows
- multi-turn clinical conversations with session memory

## Tests

Backend:

```bash
npm test --prefix backend -- --runInBand
```

Frontend:

```bash
CI=true REACT_APP_API_URL=http://localhost:8000/api npm test --prefix frontend -- --watch=false
REACT_APP_API_URL=http://localhost:8000/api npm run build --prefix frontend
```

## Publishing Guidance

- Use a clean public repository created from sanitized files only
- Do not publish local `.env` files, runtime session folders, or `node_modules`
- Rotate any credentials that were ever committed before sharing a public fork
