import "@/logger.global";
import {
  ChannelType,
  Client,
  GatewayIntentBits,
  type GuildBasedChannel,
} from "discord.js";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import config from "@/config";
import {
  cleanChannelName,
  keyEntities,
  toCamelCase,
} from "@/services/discord/entities/keys";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

interface DiscordEntities {
  roles: Record<string, string>;
  channels: Record<string, Record<string, string>>;
  categories: Record<string, string>;
}

/**
 * Ensure directory exists, create if doesn't
 */
async function ensureDir(dirPath: string): Promise<void> {
  try {
    await fs.access(dirPath);
  } catch {
    await fs.mkdir(dirPath, { recursive: true });
    console.log(`Created directory: ${dirPath}`);
  }
}

/**
 * Generate TypeScript type definitions from entities
 */
function generateTypeDefinitions(entities: DiscordEntities): string {
  const lines: string[] = [];

  // Generate MemberRolesConfig interface
  lines.push("interface MemberRolesConfig {");
  for (const [key] of Object.entries(entities.roles)) {
    lines.push(`  readonly ${key}: string;`);
  }
  lines.push("}\n");

  // Generate ChannelConfig interface
  lines.push("interface ChannelConfig {");
  for (const [categoryKey, channels] of Object.entries(entities.channels)) {
    lines.push(`  readonly ${categoryKey}: {`);
    for (const [channelKey] of Object.entries(channels)) {
      lines.push(`    readonly ${channelKey}: string;`);
    }
    lines.push("  };\n");
  }
  lines.push("}\n");

  // Generate CategoriesConfig interface
  lines.push("interface CategoriesConfig {");
  for (const [key] of Object.entries(entities.categories)) {
    lines.push(`  readonly ${key}: string;`);
  }
  lines.push("}\n");

  // Export all interfaces
  lines.push(
    "export type { MemberRolesConfig, ChannelConfig, CategoriesConfig };",
  );

  return lines.join("\n");
}

/**
 * Scrape all Discord entities from the guild
 */
async function scrapeDiscordEntities(): Promise<void> {
  console.log("Initializing Discord bot...\n");

  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
  });

  try {
    // Login to Discord
    await client.login(config.discord.bots.main.token);
    console.log(`✓ Logged in as ${client.user?.tag}\n`);

    // Get the guild
    const guild = await client.guilds.fetch(config.discord.guild.id);
    console.log(`✓ Connected to guild: ${guild.name}\n`);

    // Fetch all channels, roles, and categories
    await guild.channels.fetch();
    await guild.roles.fetch();

    const entities: DiscordEntities = {
      roles: {},
      channels: {},
      categories: {},
    };

    // ========================================================================
    // SCRAPE ROLES
    // ========================================================================
    console.log("Scraping roles...");
    const roles = guild.roles.cache
      .filter((role) => !role.managed && role.name !== "@everyone")
      .sort((a, b) => b.position - a.position);

    entities.roles = keyEntities("Role", roles.values());
    for (const role of roles.values()) {
      console.log(`   ✓ ${role.name} -> ${toCamelCase(role.name)}`);
    }

    // ========================================================================
    // SCRAPE CATEGORIES
    // ========================================================================
    console.log("\nScraping categories...");
    const categories = guild.channels.cache.filter(
      (channel) => channel.type === ChannelType.GuildCategory,
    );

    entities.categories = keyEntities("Category", categories.values());
    for (const category of categories.values()) {
      console.log(`   ✓ ${category.name} -> ${toCamelCase(category.name)}`);
    }

    // ========================================================================
    // SCRAPE CHANNELS (organized by category)
    // ========================================================================
    console.log("\nScraping channels...");

    // Group channels by category
    const channelsByCategory = new Map<string, GuildBasedChannel[]>();

    const channels = guild.channels.cache.filter(
      (channel) =>
        channel.type === ChannelType.GuildText ||
        channel.type === ChannelType.GuildVoice ||
        channel.type === ChannelType.GuildAnnouncement ||
        channel.type === ChannelType.GuildForum,
    );

    for (const channel of channels.values()) {
      const categoryId = channel.parentId || "uncategorized";
      if (!channelsByCategory.has(categoryId)) {
        channelsByCategory.set(categoryId, []);
      }
      channelsByCategory.get(categoryId)!.push(channel);
    }

    // Organize channels by category
    for (const [categoryId, channels] of channelsByCategory.entries()) {
      let categoryKey: string;

      if (categoryId === "uncategorized") {
        categoryKey = "uncategorized";
      } else {
        const category = guild.channels.cache.get(categoryId);
        categoryKey = category ? toCamelCase(category.name) : "unknown";
      }

      entities.channels[categoryKey] = keyEntities(
        `Channel in ${categoryKey}`,
        channels,
        (name) => toCamelCase(cleanChannelName(name, categoryKey)),
      );

      for (const channel of channels) {
        // Clean the channel name (especially for serverStats)
        const cleanedName = cleanChannelName(channel.name, categoryKey);
        const channelKey = toCamelCase(cleanedName);
        const channelType =
          channel.type === ChannelType.GuildVoice
            ? "voice"
            : channel.type === ChannelType.GuildForum
              ? "forum"
              : "text";

        // Show what was cleaned if applicable
        const cleanedIndicator =
          cleanedName !== channel.name
            ? ` (cleaned from "${channel.name}")`
            : "";
        const icon =
          channelType === "voice" ? "🔊" : channelType === "forum" ? "💬" : "#";
        console.log(
          `   ✓ ${icon}${cleanedName} -> ${categoryKey}.${channelKey}${cleanedIndicator}`,
        );
      }
    }

    // ========================================================================
    // WRITE FILES
    // ========================================================================
    const outputDir = path.resolve(__dirname, "../../config");
    await ensureDir(outputDir);

    // Write JSON file
    const jsonPath = path.join(outputDir, "discord-entities.json");
    const jsonContent = JSON.stringify(entities, null, 2);
    await fs.writeFile(jsonPath, jsonContent, "utf-8");

    // Write TypeScript types file
    const typesPath = path.join(outputDir, "discord.types.ts");
    const typesContent = generateTypeDefinitions(entities);
    await fs.writeFile(typesPath, typesContent, "utf-8");

    console.log(`\nSuccessfully scraped Discord entities!\n`);
    console.log(`JSON file:  ${jsonPath}`);
    console.log(`Types file: ${typesPath}`);
    console.log(`\nStatistics:`);
    console.log(`   Roles:      ${Object.keys(entities.roles).length}`);
    console.log(`   Categories: ${Object.keys(entities.categories).length}`);
    console.log(
      `   Channels:   ${Object.values(entities.channels).reduce((sum, cat) => sum + Object.keys(cat).length, 0)}`,
    );

    process.exit(0);
  } catch (error) {
    console.error("\nFailed to scrape Discord entities:");
    console.error(error);
    process.exit(1);
  } finally {
    await client.destroy();
  }
}

void scrapeDiscordEntities();
