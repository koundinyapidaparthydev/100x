export async function enrichFromConnections(connections: unknown[]) {
  if (connections.length) throw Error("External connections disabled in demo");
  return { servers: [], calls: [], snippets: [] };
}
