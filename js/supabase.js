import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
export const configured = SUPABASE_URL.startsWith('http');
export const db = createClient(configured ? SUPABASE_URL : 'https://example.invalid', configured ? SUPABASE_KEY : 'missing');
