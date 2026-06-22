import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://cgyxcpartneoiwcgsjdc.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNneXhjcGFydG5lb2l3Y2dzamRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDAyOTksImV4cCI6MjA5NzQxNjI5OX0.MkSpRxfmwPdv5tPTmhLSlOKr-RMEKsZgI78i5vcB620";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
