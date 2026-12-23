import available from '../.tmp/data/navigation.json';

export { available };
export const directory = [
  ["agent_loop","tool_dispatch","deferred_loading","permission_hooks"],
  ["electron_shell","sidecar_server","session_management","model_routing","jsonl_transcript"],
  ["workspace_memory","user_memory","cloud_memory"],
  ["output_externalization","context_compact","prompt_assembly"],
  ["skills_system","mcp_connectors","experts_system"],
  ["visualizer","result_presentation"],["sqlite_database","automation_scheduler","audit_sandbox","comprehensive"]
];
const root = "https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b/";

export function localPath(key: string) {
  if (!available.includes(key)) throw new Error('Missing local chapter ' + key);
  return '/zh/' + key + '/';
}

export function origin(key: string) {
  const slug = directory.flat()[Number(key.slice(1)) - 1];
  if (!slug) throw new Error('Unknown chapter ' + key);
  return root + key + '_' + slug;
}

export const first = localPath(available[0]);
export const adjacent = (key: string) => available.includes(key) ? localPath(key) : origin(key);
