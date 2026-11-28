import type { Catalog } from "@/features/admin/tools/title-generator/engine/assets";
import type { TitleLayer } from "@/features/admin/tools/title-generator/engine/types";
import type { LayerUpdate } from "@/features/admin/tools/title-generator/hooks/use-title-project";

export type LayerTabProps = {
  layer: TitleLayer;
  catalog: Catalog;
  onChange: (update: LayerUpdate) => void;
};
