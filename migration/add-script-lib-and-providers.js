require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error('DIRECT_URL or DATABASE_URL is required');
const client = new Client({ connectionString });

const seeds = [
  ['res_workflow_audit','audit','Audit de workflow 15 min','Diagnostic opérationnel sur un workflow qui bouchonne','AUDIT'],
  ['res_handoff_template','template','Template brief handoff','Format brief client → delivery, prêt à copier dans Notion','HANDOFF'],
  ['res_automation_map','guide','Carte des 15 automations','Les 15 automations qui remplacent 10h de travail/sem','AUTOMATIONS'],
  ['res_crm_setup','template','Setup CRM Airtable base','Base Airtable CRM prête à importer pour agence B2B','CRM'],
  ['res_onboarding','template','Séquence onboarding client','Automation Make complète pour onboarder un nouveau client','ONBOARDING'],
  ['res_cold_system','teardown','Teardown cold outreach',"Analyse d'un système d'outbound à $50k/mois",'COLDOUT'],
];

(async () => {
  await client.connect();
  await client.query('BEGIN');
  try {
    await client.query(`CREATE TABLE IF NOT EXISTS script_structures_lib (id TEXT PRIMARY KEY,name TEXT NOT NULL,category TEXT,beats TEXT,template TEXT,best_for_formats TEXT[] DEFAULT '{}',uses_count INTEGER DEFAULT 0,active BOOLEAN DEFAULT true,airtable_id TEXT,created_at TIMESTAMP DEFAULT now())`);
    await client.query(`CREATE TABLE IF NOT EXISTS ctas (id TEXT PRIMARY KEY,name TEXT NOT NULL,kind TEXT DEFAULT 'general',keyword TEXT,text TEXT,destination TEXT,tracking_tag TEXT,active BOOLEAN DEFAULT true,created_at TIMESTAMP DEFAULT now())`);
    await client.query(`CREATE TABLE IF NOT EXISTS resources (id TEXT PRIMARY KEY,name TEXT NOT NULL,kind TEXT NOT NULL,description TEXT,url TEXT,keyword TEXT,tags TEXT[] DEFAULT '{}',uses_count INTEGER DEFAULT 0,active BOOLEAN DEFAULT true,created_at TIMESTAMP DEFAULT now())`);
    await client.query(`ALTER TABLE ctas ADD COLUMN IF NOT EXISTS resource_id TEXT REFERENCES resources(id)`);
    await client.query(`ALTER TABLE scripts ADD COLUMN IF NOT EXISTS structure_lib_id TEXT REFERENCES script_structures_lib(id)`);
    await client.query(`CREATE TABLE IF NOT EXISTS ai_providers (id TEXT PRIMARY KEY,display_name TEXT NOT NULL,enabled BOOLEAN DEFAULT false,api_key_env_var TEXT,base_url TEXT,monthly_budget_usd NUMERIC DEFAULT 0,created_at TIMESTAMP DEFAULT now())`);
    await client.query(`CREATE TABLE IF NOT EXISTS ai_models (id TEXT PRIMARY KEY,provider_id TEXT NOT NULL REFERENCES ai_providers(id),model_name TEXT NOT NULL,display_name TEXT NOT NULL,input_price_per_1m NUMERIC,output_price_per_1m NUMERIC,context_window INTEGER,tier TEXT,active BOOLEAN DEFAULT true)`);
    await client.query(`CREATE TABLE IF NOT EXISTS agent_model_bindings (agent_name TEXT PRIMARY KEY,model_id TEXT NOT NULL REFERENCES ai_models(id),temperature NUMERIC DEFAULT 0.7,max_tokens INTEGER DEFAULT 2000)`);
    await client.query(`ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS provider_id TEXT`);
    await client.query(`ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS model_name TEXT`);
    for (const [id,kind,name,description,keyword] of seeds) await client.query(`INSERT INTO resources (id,kind,name,description,keyword) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING`,[id,kind,name,description,keyword]);
    for (const row of [
      ['cta_follow','Follow','general',null,'Follow for more operator-level systems.'],['cta_comment','Comment','comment_keyword','COMMENT','Comment COMMENT and I’ll send it.'],['cta_dm','DM me','comment_keyword','DM','Send me DM and I’ll point you to the right system.'],['cta_audit','Get the audit','value_asset','AUDIT','Comment AUDIT to get the workflow audit.'],['cta_handoff','Get the handoff','value_asset','HANDOFF','Comment HANDOFF to get the brief template.'],['cta_automation','Get the map','value_asset','AUTOMATIONS','Comment AUTOMATIONS for the map.'],['cta_save','Save this','general',null,'Save this for your next build.'],['cta_reply','Reply with your take','general',null,'Reply with your take.']
    ]) await client.query(`INSERT INTO ctas (id,name,kind,keyword,text) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING`,row);
    for (const row of [
      ['openai','OpenAI',true,'OPENAI_API_KEY',null,100],['anthropic','Anthropic',false,'ANTHROPIC_API_KEY',null,100],['openrouter','OpenRouter',false,'OPENROUTER_API_KEY','https://openrouter.ai/api/v1',100],['ollama','Ollama (local)',false,null,process.env.OLLAMA_BASE_URL||'http://localhost:11434/v1',0]
    ]) await client.query(`INSERT INTO ai_providers (id,display_name,enabled,api_key_env_var,base_url,monthly_budget_usd) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING`,row);
    for (const row of [
      ['openai_gpt4o','openai','gpt-4o','GPT-4o',2.5,10,128000,'strong'],['openai_gpt4o_mini','openai','gpt-4o-mini','GPT-4o mini',.15,.6,128000,'fast'],['anthropic_sonnet','anthropic','claude-sonnet-4-6','Claude Sonnet 4.6',3,15,200000,'strong'],['anthropic_haiku','anthropic','claude-haiku-4-5','Claude Haiku 4.5',.8,4,200000,'fast'],['openrouter_sonnet','openrouter','anthropic/claude-sonnet-4-6','Claude Sonnet via OR',3,15,200000,'strong'],['ollama_llama_70b','ollama','llama3.1:70b','Llama 3.1 70B local',0,0,131072,'balanced']
    ]) await client.query(`INSERT INTO ai_models (id,provider_id,model_name,display_name,input_price_per_1m,output_price_per_1m,context_window,tier) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING`,row);
    for (const row of [['helios-chat','openai_gpt4o'],['score-idea','anthropic_haiku'],['hook-engine','anthropic_haiku'],['scrape-analyzer','anthropic_haiku'],['generate-script','anthropic_sonnet'],['rewrite-hook','anthropic_sonnet'],['waterfall','anthropic_sonnet'],['scrape-rewriter','anthropic_sonnet']]) await client.query(`INSERT INTO agent_model_bindings (agent_name,model_id) VALUES ($1,$2) ON CONFLICT (agent_name) DO NOTHING`,row);
    await client.query('COMMIT');
    console.log('V11 migration complete: resources, providers, models and bindings ready.');
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { await client.end(); }
})().catch(error => { console.error(error); process.exit(1); });
