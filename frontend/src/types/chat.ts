export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
  toolsUsed?: string[];
  timestamp: Date;
}

export interface Citation {
  type: 'fhir' | 'pubmed' | 'web';
  source: string;
  url?: string;
  reliability: 'primary' | 'peer_reviewed' | 'web';
  timestamp: string;
}
