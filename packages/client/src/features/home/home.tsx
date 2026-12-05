import { SkinApiPromo } from "@/components/skin-api-promo";
import { CommunitySection } from "./components/community-section";
import { EconomySection } from "./components/economy-section";
import { FeaturesSection } from "./components/features-section";
import { HeroSection } from "./components/hero-section";
import { JoinSection } from "./components/join-section";
import { ModsSection } from "./components/mods-section";

export function Home() {
  return (
    <div>
      <HeroSection />
      <FeaturesSection />
      <CommunitySection />
      <ModsSection />
      <EconomySection />
      <SkinApiPromo />
      <JoinSection />
    </div>
  );
}
