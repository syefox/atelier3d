import type { Metadata } from "next";
import { RingConfigurator } from "@/components/RingConfigurator";
import { searchParamsFromRecord } from "@/lib/config-schema";
import { decodeRingConfig } from "@/lib/ring-schema";

export const metadata: Metadata = {
  title: "atelier3d · Ring Configurator",
  description: "Configure a procedural 3D engagement ring: metal, setting, gemstone, cut, carat, band, size and engraving.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function RingPage({ searchParams }: { searchParams: SearchParams }) {
  const initialConfig = decodeRingConfig(searchParamsFromRecord(await searchParams));
  return <RingConfigurator initialConfig={initialConfig} />;
}
