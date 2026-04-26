import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://wfpzukyzcmoqpetxqqla.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndmcHp1a3l6Y21vcXBldHhxcWxhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI1MzcyMDksImV4cCI6MjA4ODExMzIwOX0.xpFzxWYCJ1pkOjAAwNeSfTct8Opl9HGtu2B76g1JUwg';

export const supabase = createClient(supabaseUrl, supabaseKey);
