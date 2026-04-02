const tokenCache = new Map<string, string>();

export async function getVideoUrl(roomId: string): Promise<string> {
  const base = `${window.location.origin}/videochamada/${roomId}`;
  
  let token = tokenCache.get(roomId);
  if (!token) {
    try {
      const res = await fetch(`/api/videochamada/token/${roomId}`);
      if (res.ok) {
        const data = await res.json();
        token = data.token;
        if (token) tokenCache.set(roomId, token);
      } else {
        console.error("[video-token] Falha ao obter token:", res.status);
      }
    } catch (err) {
      console.error("[video-token] Erro de rede ao obter token:", err);
    }
  }
  
  if (!token) {
    throw new Error("Não foi possível gerar o link seguro da videochamada");
  }
  
  return `${base}?token=${token}`;
}
