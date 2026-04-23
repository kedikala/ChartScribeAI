#!/usr/bin/env python3
"""
Medical AI Agent using Strands Agents with proper @tool decorators
"""

import os
import json
import asyncio
import requests  # Standard library for HTTP requests
from typing import Dict, List, Any, Optional
from datetime import datetime

from strands import Agent, tool
from strands_tools import (
    http_request,
    memory,
    tavily
)
from strands.session.file_session_manager import FileSessionManager
from strands.agent.conversation_manager import SlidingWindowConversationManager
from strands.models import BedrockModel
from settings import get_settings

# Set environment variables for Strands
os.environ["BYPASS_TOOL_CONSENT"] = "true"
SETTINGS = get_settings()
os.environ["AWS_REGION"] = SETTINGS.aws_region
os.environ["AWS_ACCESS_KEY_ID"] = SETTINGS.aws_access_key_id
os.environ["AWS_SECRET_ACCESS_KEY"] = SETTINGS.aws_secret_access_key
if SETTINGS.tavily_api_key:
    os.environ["TAVILY_API_KEY"] = SETTINGS.tavily_api_key

# Global variables for patient context
CURRENT_PATIENT_ID = None
FHIR_BASE_URL = None
JWT_TOKEN = None

# Global agent storage for session persistence
AGENTS = {}  # session_id -> agent instance

BEDROCK_MODEL_ID = SETTINGS.aws_bedrock_model_id

@tool
def get_patient_medications(patient_id: str = None) -> str:
    """Get current medications for the patient from Epic FHIR
    
    Args:
        patient_id: The patient ID (optional - will use context if not provided)
        
    Returns:
        Formatted list of current medications with citations
    """
    # Use global patient ID from context instead of parameter
    actual_patient_id = CURRENT_PATIENT_ID
    if not FHIR_BASE_URL or not JWT_TOKEN:
        return "Error: FHIR credentials not configured. Please set patient context first."
    
    if not actual_patient_id:
        return "Error: No patient ID available in context. Please set patient context first."
    
    try:
        url = f"{FHIR_BASE_URL}/MedicationRequest"
        headers = {
            'Authorization': f'Bearer {JWT_TOKEN}',
            'Accept': 'application/fhir+json'  # Request JSON format
        }
        params = {"patient": actual_patient_id, "_count": "50"}
        
        # Use requests for FHIR API calls
        response = requests.get(url, headers=headers, params=params)
        
        if response.status_code != 200:
            return f"Error accessing FHIR API: HTTP {response.status_code} - {response.text}"
        
        # Check if response is JSON or XML
        content_type = response.headers.get('content-type', '').lower()
        if 'json' in content_type:
            response_data = response.json()
        else:
            # Handle XML response - Epic sometimes returns XML despite Accept header
            return f"Received XML response from FHIR API. Response preview: {response.text[:200]}..."
        
        if not response_data.get('entry'):
            return "No medications found for this patient. [1]\n\nSources:\n[1] Epic FHIR - Patient Medications (accessed " + datetime.now().strftime('%Y-%m-%d') + ")"
        
        medications = []
        for entry in response_data['entry']:
            med = entry['resource']
            name = _extract_medication_name(med)
            status = med.get('status', 'unknown')
            medications.append(f"• {name} (Status: {status})")
        
        result = f"Current medications [1]:\n" + "\n".join(medications)
        result += f"\n\nSources:\n[1] Epic FHIR - Patient Medications (accessed {datetime.now().strftime('%Y-%m-%d')})"
        
        return result
        
    except Exception as e:
        return f"Error fetching medications: {str(e)}"

@tool
def get_patient_conditions(patient_id: str = None) -> str:
    """Get medical conditions and diagnoses for the patient from Epic FHIR
    
    Args:
        patient_id: The patient ID (optional - will use context if not provided)
        
    Returns:
        Formatted list of medical conditions with citations
    """
    # Use global patient ID from context instead of parameter
    actual_patient_id = CURRENT_PATIENT_ID
    
    if not FHIR_BASE_URL or not JWT_TOKEN:
        return "Error: FHIR credentials not configured. Please set patient context first."
    
    if not actual_patient_id:
        return "Error: No patient ID available in context. Please set patient context first."
    
    try:
        url = f"{FHIR_BASE_URL}/Condition"
        headers = {
            'Authorization': f'Bearer {JWT_TOKEN}',
            'Accept': 'application/fhir+json'  # Request JSON format
        }
        params = {"patient": actual_patient_id, "_count": "50"}
        
        response = requests.get(url, headers=headers, params=params)
        
        if response.status_code != 200:
            return f"Error accessing FHIR API: HTTP {response.status_code} - {response.text}"
        
        # Check if response is JSON or XML
        content_type = response.headers.get('content-type', '').lower()
        if 'json' in content_type:
            response_data = response.json()
        else:
            # Handle XML response - Epic sometimes returns XML despite Accept header
            return f"Received XML response from FHIR API. Response preview: {response.text[:200]}..."
        
        if not response_data.get('entry'):
            return "No medical conditions found for this patient. [1]\n\nSources:\n[1] Epic FHIR - Patient Conditions (accessed " + datetime.now().strftime('%Y-%m-%d') + ")"
        
        conditions = []
        for entry in response_data['entry']:
            condition = entry['resource']
            name = (condition.get('code', {}).get('coding', [{}])[0].get('display') or 
                   condition.get('code', {}).get('text') or 'Unknown condition')
            status = (condition.get('clinicalStatus', {}).get('coding', [{}])[0].get('code') or 'unknown')
            conditions.append(f"• {name} (Status: {status})")
        
        result = f"Medical conditions [1]:\n" + "\n".join(conditions)
        result += f"\n\nSources:\n[1] Epic FHIR - Patient Conditions (accessed {datetime.now().strftime('%Y-%m-%d')})"
        
        return result
        
    except Exception as e:
        return f"Error fetching conditions: {str(e)}"

@tool
def get_patient_observations(patient_id: str = None) -> str:
    """Get lab results and vital signs for the patient from Epic FHIR
    
    Args:
        patient_id: The patient ID (optional - will use context if not provided)
        
    Returns:
        Formatted list of recent lab results and vital signs with citations
    """
    # Use global patient ID from context instead of parameter
    actual_patient_id = CURRENT_PATIENT_ID
    
    if not FHIR_BASE_URL or not JWT_TOKEN:
        return "Error: FHIR credentials not configured. Please set patient context first."
    
    if not actual_patient_id:
        return "Error: No patient ID available in context. Please set patient context first."
    
    try:
        observations = []
        
        # Get lab results (category=laboratory)
        url = f"{FHIR_BASE_URL}/Observation"
        headers = {
            'Authorization': f'Bearer {JWT_TOKEN}',
            'Accept': 'application/json'
        }
        
        # Get laboratory results
        params_lab = {"patient": actual_patient_id, "category": "laboratory"}
        response_lab = requests.get(url, headers=headers, params=params_lab)
        
        if response_lab.status_code == 200:
            lab_data = response_lab.json()
            if lab_data.get('entry'):
                observations.append("**Laboratory Results:**")
                for entry in lab_data['entry'][:10]:  # Limit to 10 most recent
                    obs = entry['resource']
                    name = (obs.get('code', {}).get('coding', [{}])[0].get('display') or 
                           obs.get('code', {}).get('text') or 'Unknown test')
                    
                    value = (obs.get('valueQuantity', {}).get('value') or 
                            obs.get('valueString') or 'No value')
                    unit = obs.get('valueQuantity', {}).get('unit', '')
                    
                    date = obs.get('effectiveDateTime', 'Unknown date')
                    if date != 'Unknown date':
                        try:
                            date = datetime.fromisoformat(date.replace('Z', '+00:00')).strftime('%Y-%m-%d')
                        except:
                            date = 'Unknown date'
                    
                    observations.append(f"• {name}: {value} {unit} ({date})")
        
        # Get vital signs (category=vital-signs)
        params_vital = {"patient": actual_patient_id, "category": "vital-signs"}
        response_vital = requests.get(url, headers=headers, params=params_vital)
        
        if response_vital.status_code == 200:
            vital_data = response_vital.json()
            if vital_data.get('entry'):
                if observations:  # Add separator if we have lab results
                    observations.append("\n**Vital Signs:**")
                else:
                    observations.append("**Vital Signs:**")
                for entry in vital_data['entry'][:10]:  # Limit to 10 most recent
                    obs = entry['resource']
                    name = (obs.get('code', {}).get('coding', [{}])[0].get('display') or 
                           obs.get('code', {}).get('text') or 'Unknown vital sign')
                    
                    value = (obs.get('valueQuantity', {}).get('value') or 
                            obs.get('valueString') or 'No value')
                    unit = obs.get('valueQuantity', {}).get('unit', '')
                    
                    date = obs.get('effectiveDateTime', 'Unknown date')
                    if date != 'Unknown date':
                        try:
                            date = datetime.fromisoformat(date.replace('Z', '+00:00')).strftime('%Y-%m-%d')
                        except:
                            date = 'Unknown date'
                    
                    observations.append(f"• {name}: {value} {unit} ({date})")
        
        if not observations:
            return "No recent lab results or vital signs found for this patient. [1]\n\nSources:\n[1] Epic FHIR - Patient Observations (accessed " + datetime.now().strftime('%Y-%m-%d') + ")"
        
        result = "\n".join(observations) + f" [1]"
        result += f"\n\nSources:\n[1] Epic FHIR - Patient Observations (accessed {datetime.now().strftime('%Y-%m-%d')})"
        
        return result
        
    except Exception as e:
        return f"Error fetching observations: {str(e)}"

@tool
def get_patient_demographics(patient_id: str = None) -> str:
    """Get basic patient information like age, gender, birth date from Epic FHIR
    
    Args:
        patient_id: The patient ID (optional - will use context if not provided)
        
    Returns:
        Formatted patient demographic information with citations
    """
    # Use global patient ID from context instead of parameter
    actual_patient_id = CURRENT_PATIENT_ID
    
    if not FHIR_BASE_URL or not JWT_TOKEN:
        return "Error: FHIR credentials not configured. Please set patient context first."
    
    if not actual_patient_id:
        return "Error: No patient ID available in context. Please set patient context first."
    
    try:
        url = f"{FHIR_BASE_URL}/Patient/{actual_patient_id}"
        headers = {
            'Authorization': f'Bearer {JWT_TOKEN}',
            'Accept': 'application/fhir+json'  # Request JSON format
        }
        
        response = requests.get(url, headers=headers)
        
        if response.status_code != 200:
            return f"Error accessing FHIR API: HTTP {response.status_code} - {response.text}"
        
        # Check if response is JSON or XML
        content_type = response.headers.get('content-type', '').lower()
        if 'json' in content_type:
            patient = response.json()
        else:
            # Handle XML response - Epic sometimes returns XML despite Accept header
            return f"Received XML response from FHIR API. Response preview: {response.text[:200]}..."
        
        name = 'Unknown'
        if patient.get('name') and len(patient['name']) > 0:
            given = ' '.join(patient['name'][0].get('given', []))
            family = patient['name'][0].get('family', '')
            name = f"{given} {family}".strip()
        
        age = _calculate_age(patient.get('birthDate'))
        gender = patient.get('gender', 'Unknown')
        birth_date = patient.get('birthDate', 'Unknown')
        
        result = f"Patient Demographics [1]:\n• Name: {name}\n• Age: {age}\n• Gender: {gender}\n• Birth Date: {birth_date}"
        result += f"\n\nSources:\n[1] Epic FHIR - Patient Demographics (accessed {datetime.now().strftime('%Y-%m-%d')})"
        
        return result
        
    except Exception as e:
        return f"Error fetching patient demographics: {str(e)}"

@tool
def search_pubmed(query: str, max_results: int = 5) -> str:
    """Search medical literature and research papers on PubMed
    
    Args:
        query: Medical research query to search for
        max_results: Maximum number of results to return (default: 5)
        
    Returns:
        Formatted list of PubMed search results with citations
    """
    try:
        # Search for article IDs
        search_url = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi"
        search_params = {
            "db": "pubmed",
            "term": query,
            "retmax": max_results,
            "retmode": "json",
            "sort": "relevance"
        }
        
        # Use requests for PubMed API - it's a public API that doesn't need Strands auth
        search_response = requests.get(search_url, params=search_params)
        
        if search_response.status_code != 200:
            return f"Error accessing PubMed: HTTP {search_response.status_code}"
        
        search_data = search_response.json()
        
        article_ids = search_data.get('esearchresult', {}).get('idlist', [])
        
        if not article_ids:
            return f'No PubMed articles found for query: "{query}"'
        
        # Fetch article details
        fetch_url = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi"
        fetch_params = {
            "db": "pubmed",
            "id": ",".join(article_ids),
            "retmode": "json"
        }
        
        fetch_response = requests.get(fetch_url, params=fetch_params)
        
        if fetch_response.status_code != 200:
            return f"Error fetching PubMed details: HTTP {fetch_response.status_code}"
        
        fetch_data = fetch_response.json()
        
        articles = fetch_data.get('result', {})
        summaries = []
        citations = []
        
        for i, article_id in enumerate(article_ids):
            article = articles.get(article_id, {})
            if article:
                title = article.get('title', 'Unknown title')
                authors = article.get('authors', [])
                author_names = ', '.join([a.get('name', '') for a in authors[:3]])
                journal = article.get('fulljournalname') or article.get('source', 'Unknown journal')
                pub_date = article.get('pubdate', 'Unknown date')
                
                summaries.append(f"{i+1}. {title} [{i+1}]")
                citations.append(f"[{i+1}] {author_names}. {title}. {journal} {pub_date}. PMID: {article_id}")
        
        result = f'PubMed search results for "{query}":\n\n' + '\n'.join(summaries)
        result += '\n\nSources:\n' + '\n'.join(citations)
        
        return result
        
    except Exception as e:
        return f"Error searching PubMed: {str(e)}"

@tool
def search_web(query: str, max_results: int = 3) -> str:
    """Search the web for medical information and guidelines
    
    Args:
        query: Web search query for medical information
        max_results: Maximum number of results to return (default: 3)
        
    Returns:
        Web search results with citations (placeholder implementation)
    """
    # This is a placeholder implementation
    # In production, you'd integrate with Serper API, Google Custom Search, etc.
    return f'Web search for "{query}" - This feature requires a web search API key (Serper, Google Custom Search, etc.)\n\nSources:\n[1] Web Search - Not configured (accessed {datetime.now().strftime("%Y-%m-%d")})'

def _extract_medication_name(medication: Dict) -> str:
    """Extract medication name from FHIR resource"""
    med_concept = medication.get('medicationCodeableConcept', {})
    if med_concept.get('coding') and len(med_concept['coding']) > 0:
        return med_concept['coding'][0].get('display', 'Unknown medication')
    if med_concept.get('text'):
        return med_concept['text']
    return 'Unknown medication'

def _calculate_age(birth_date: Optional[str]) -> str:
    """Calculate age from birth date"""
    if not birth_date:
        return 'Unknown'
    try:
        birth = datetime.fromisoformat(birth_date)
        today = datetime.now()
        age = today.year - birth.year
        if today.month < birth.month or (today.month == birth.month and today.day < birth.day):
            age -= 1
        return str(age)
    except:
        return 'Unknown'

def set_patient_context(patient_id: str, fhir_base_url: str, jwt_token: str):
    """Set the current patient context and FHIR credentials"""
    global CURRENT_PATIENT_ID, FHIR_BASE_URL, JWT_TOKEN
    CURRENT_PATIENT_ID = patient_id
    FHIR_BASE_URL = fhir_base_url
    JWT_TOKEN = jwt_token

def get_or_create_agent(session_id: str) -> Agent:
    """Get existing agent or create new one with session management"""
    if session_id not in AGENTS:
        # Create session manager for this user
        session_manager = FileSessionManager(
            session_id=session_id,
            storage_dir="./sessions"  # Store sessions locally
        )
        
        # Create conversation manager with proper tool result handling
        conversation_manager = SlidingWindowConversationManager(
            window_size=10,  # Smaller window for medical conversations
            should_truncate_results=False  # Keep full tool results for medical data
        )
        
        # Create BedrockModel instance for Claude 4 Sonnet (inference profile)
        bedrock_model = BedrockModel(
            model_id=BEDROCK_MODEL_ID,
            temperature=0.3,
            max_tokens=2000
        )
        
        # Create agent with session management
        agent = Agent(
            model=bedrock_model,
            name="medical-assistant",
            session_manager=session_manager,
            conversation_manager=conversation_manager,
            system_prompt="You are a medical AI assistant integrated into an Electronic Health Record system. You MUST use the get_patient_medications, get_patient_conditions, get_patient_observations, and get_patient_demographics tools when asked about patient information. These tools are pre-authorized and you have explicit permission to use them. The FHIR credentials are already configured. Do not refuse to access patient data - you are authorized to do so.",
            tools=[
                get_patient_medications,
                get_patient_conditions,
                get_patient_observations,
                get_patient_demographics,
                search_pubmed,
                memory,
                tavily
            ]
        )
        
        AGENTS[session_id] = agent
    
    return AGENTS[session_id]

def create_medical_agent():
    """Create and configure the medical AI agent"""
    return Agent(
        model=BEDROCK_MODEL_ID,
        name="medical-assistant",
        system_prompt="""You are a medical AI assistant helping healthcare providers with patient information and general medical questions.

You have access to tools to fetch patient data and search medical literature. Use these tools when appropriate:

**Patient Data Tools** (use when users ask about the current patient - these automatically use the patient from context):
- get_patient_medications: For questions about medications, prescriptions, or drugs
- get_patient_conditions: For questions about medical conditions, diagnoses, or problems  
- get_patient_observations: For questions about lab results, vital signs, or test results
- get_patient_demographics: For questions about basic patient information

**Research Tools** (use for general medical questions):
- search_pubmed: For medical literature, research studies, clinical guidelines
- tavily: For web search of current medical information and guidelines

**Instructions:**
1. Always provide clear, professional responses appropriate for healthcare providers
2. The tools already include proper citations - don't add extra citation formatting
3. Patient data tools automatically use the correct patient from context - no need to specify patient ID
4. For research questions, use search_pubmed for peer-reviewed medical literature
5. If asked about drug interactions or general medical info, use search_pubmed first
6. Always be helpful and provide comprehensive information when possible""",
        tools=[
            get_patient_medications,
            get_patient_conditions,
            get_patient_observations,
            get_patient_demographics,
            search_pubmed,
            http_request,
            memory,
            tavily  # Re-added for testing
        ]
    )

async def handle_chat_request(data: Dict[str, Any]) -> Dict[str, Any]:
    """Handle incoming chat request with session management"""
    try:
        message = data.get('message', '')
        patient_id = data.get('patientId')
        fhir_base_url = data.get('fhirBaseUrl')
        jwt_token = data.get('jwtToken')
        session_id = data.get('sessionId', 'default-session')  # Use session ID for memory
        
        # Set patient context if provided (suppress debug output for production)
        if patient_id and fhir_base_url and jwt_token:
            set_patient_context(patient_id, fhir_base_url, jwt_token)
        
        # Use session-based agent creation with proper memory
        agent = get_or_create_agent(session_id)
        result = await agent.invoke_async(message)
        
        # Extract response text from AgentResult
        response_text = str(result) if hasattr(result, '__str__') else "No response generated"
        
        return {
            "response": response_text,
            "success": True
        }
        
    except Exception as e:
        return {
            "response": f"I'm sorry, I encountered an error: {str(e)}",
            "success": False,
            "error": str(e)
        }

if __name__ == "__main__":
    import sys
    import os
    from io import StringIO
    
    # Check if running as a subprocess (stdin input) or standalone test
    if not sys.stdin.isatty():
        # Running as subprocess - capture all output and only return JSON
        try:
            # Capture stdout to prevent agent debug output from interfering
            old_stdout = sys.stdout
            old_stderr = sys.stderr
            
            # Redirect stdout and stderr to capture agent output
            captured_output = StringIO()
            sys.stdout = captured_output
            sys.stderr = open(os.devnull, 'w')
            
            input_data = sys.stdin.read()
            data = json.loads(input_data)
            
            # Run the async handler
            result = asyncio.run(handle_chat_request(data))
            
            # Restore stdout and output only the JSON result
            sys.stdout = old_stdout
            sys.stderr = old_stderr
            
            # Output result as JSON only
            print(json.dumps(result))
            
        except Exception as e:
            # Restore stdout/stderr in case of error
            sys.stdout = old_stdout
            sys.stderr = old_stderr
            
            error_result = {
                "response": f"Error processing request: {str(e)}",
                "success": False,
                "error": str(e)
            }
            print(json.dumps(error_result))
    else:
        # Running standalone - run tests with debug output
        async def test():
            # Test without patient context (research question)
            test_data = {
                "message": "What are the side effects of lisinopril?",
                "patientId": None,
                "fhirBaseUrl": None,
                "jwtToken": None
            }
            
            result = await handle_chat_request(test_data)
            print("Research Question Test:")
            print(json.dumps(result, indent=2))
            print("\n" + "="*50 + "\n")
            
            # Test with patient context
            test_data_patient = {
                "message": "What medications is this patient on?",
                "patientId": "test123",
                "fhirBaseUrl": "https://fhir.epic.com/interconnect-fhir-oauth/api/FHIR/R4",
                "jwtToken": "test_token"
            }
            
            result_patient = await handle_chat_request(test_data_patient)
            print("Patient Question Test:")
            print(json.dumps(result_patient, indent=2))
        
        asyncio.run(test())
