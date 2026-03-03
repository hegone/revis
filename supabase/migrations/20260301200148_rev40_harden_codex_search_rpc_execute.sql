REVOKE ALL ON FUNCTION public.search_codex_entries_for_work(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_codex_entries_for_work(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_codex_entries_for_work(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO service_role;;
