export type DocumentInfo = {
  id: string;
  name: string;
  status: string;
  pages: number;
};
export type Passage = {
  id: string;
  document_id: string;
  name: string;
  page: number;
  text: string;
  score: number;
};
export type Mode = "dense" | "lexical" | "hybrid";
 
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/service/${path}`, init);
  const result = await response.json();
  if (!response.ok) throw new Error(result.detail || "Request failed.");
  return result as T;
}
 
