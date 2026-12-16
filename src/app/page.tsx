import { Configurator } from "@/components/Configurator";
import { decodeConfigFromSearchParams, searchParamsFromRecord } from "@/lib/config-schema";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  // Decoding on the server means a shared link renders the right UI (prices, labels, RTL) on first paint.
  const initialConfig = decodeConfigFromSearchParams(searchParamsFromRecord(await searchParams));
  return <Configurator initialConfig={initialConfig} />;
}
