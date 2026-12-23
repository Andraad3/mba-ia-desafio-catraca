export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startGatewayWorker } = await import("#server/gateway.ts");
  startGatewayWorker();
}
