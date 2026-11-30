import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { testProvider } from "@/lib/llm";
import {
  configuredProviderKinds,
  isProviderConfigured,
  normalizeProviderOptions,
  normalizeProviderProfile,
  providerKindLabels,
  providerKinds,
  providerKindSchema,
  type ProviderKind,
  type ProviderProfileInput,
} from "@/lib/provider";
import { getSettings, mergeProviderProfiles, providerProfilesForSettings, saveProviderProfiles } from "@/lib/repository";

export const runtime = "nodejs";

const providerOptionsSchema = z.object({
  authMode: z.enum(["auto", "bearer", "api-key", "x-api-key"]).optional(),
  tokenMode: z.enum(["auto", "max_tokens", "max_completion_tokens"]).optional(),
  jsonMode: z.enum(["auto", "enabled", "disabled"]).optional(),
  thinkingMode: z.enum(["auto", "enabled", "disabled"]).optional(),
});

const providerProfileInput = z.object({
  providerBaseUrl: z.union([z.literal(""), z.string().url("AI 接口地址必须是完整 URL。").default("")]),
  providerModel: z.string().default(""),
  providerApiKey: z.string().optional(),
  providerOptions: providerOptionsSchema.optional(),
});

const providerInput = z.object({
  profiles: z.object({ metered: providerProfileInput.optional(), plan: providerProfileInput.optional() }).optional(),
  providerKind: providerKindSchema.optional(),
  profile: providerProfileInput.optional(),
  providerBaseUrl: z.string().url("AI 接口地址必须是完整 URL。").optional(),
  providerModel: z.string().trim().min(1, "请填写模型名称。").optional(),
  providerApiKey: z.string().optional(),
  providerOptions: providerOptionsSchema.optional(),
});

function validateAndSaveProviderProfiles(profilesInput: Partial<Record<ProviderKind, ProviderProfileInput>>): void {
  const currentProfiles = providerProfilesForSettings(getSettings());
  const nextProfiles = mergeProviderProfiles(currentProfiles, profilesInput);
  for (const kind of providerKinds) {
    if (!profilesInput[kind]) continue;
    const merged = nextProfiles[kind];
    const previous = currentProfiles[kind];
    const previousUnconfigured = !(previous.providerBaseUrl && previous.providerModel && previous.providerApiKey);
    const unchangedLegacyPartial =
      previousUnconfigured
      && merged.providerBaseUrl === previous.providerBaseUrl
      && merged.providerModel === previous.providerModel
      && merged.providerApiKey === previous.providerApiKey;
    const hasAny = Boolean(merged.providerBaseUrl || merged.providerModel || merged.providerApiKey);
    if (hasAny && !isProviderConfigured(merged) && !unchangedLegacyPartial) {
      throw new Error(`“${providerKindLabels[kind]}”配置不完整：请同时填写接口地址、模型名称和 API Key，或全部留空以清空该槽位。`);
    }
  }
  if (configuredProviderKinds(nextProfiles).length === 0) {
    throw new Error("至少需要保留一组完整的 AI 接口配置。");
  }
  saveProviderProfiles(profilesInput);
}

function profileView(profile: ReturnType<typeof normalizeProviderProfile>) {
  return {
    providerBaseUrl: profile.providerBaseUrl,
    providerModel: profile.providerModel,
    hasApiKey: Boolean(profile.providerApiKey),
    configured: isProviderConfigured(profile),
    providerOptions: profile.providerOptions,
  };
}

export function GET(request: NextRequest) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;
  try {
    const settings = getSettings();
    const profiles = settings.providerProfiles;
    return NextResponse.json({
      providerBaseUrl: settings.providerBaseUrl || "",
      providerModel: settings.providerModel || "",
      hasApiKey: Boolean(settings.providerApiKey),
      providerOptions: settings.providerOptions,
      profiles: {
        metered: profileView(profiles?.metered ?? normalizeProviderProfile(null)),
        plan: profileView(profiles?.plan ?? normalizeProviderProfile(null)),
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: NextRequest) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;
  try {
    const input = providerInput.parse(await request.json());
    if (input.profiles) {
      validateAndSaveProviderProfiles(input.profiles);
    } else if (input.providerBaseUrl && input.providerModel) {
      const currentProfiles = providerProfilesForSettings(getSettings());
      const targetKind = input.providerKind ?? configuredProviderKinds(currentProfiles)[0] ?? "metered";
      validateAndSaveProviderProfiles({
        [targetKind]: {
          providerBaseUrl: input.providerBaseUrl,
          providerModel: input.providerModel,
          providerApiKey: input.providerApiKey,
          providerOptions: input.providerOptions,
        },
      });
    } else {
      throw new Error("至少需要提交一组完整的 AI 接口配置。");
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const unauthorized = requireAuth(request);
  if (unauthorized) return unauthorized;
  try {
    const input = providerInput.parse(await request.json());
    const current = getSettings();
    const providerKind: ProviderKind = input.providerKind ?? "metered";
    const currentProfiles = providerProfilesForSettings(current);
    const currentProfile = currentProfiles[providerKind];
    const profile = input.profile ?? {
      providerBaseUrl: input.providerBaseUrl || "",
      providerModel: input.providerModel || "",
      providerApiKey: input.providerApiKey,
      providerOptions: input.providerOptions,
    };
    const testSettings = {
      ...current,
      providerProfiles: {
        ...currentProfiles,
        [providerKind]: {
          ...normalizeProviderProfile(profile),
          providerApiKey: profile.providerApiKey?.trim() || currentProfile.providerApiKey,
          providerOptions: normalizeProviderOptions({ ...currentProfile.providerOptions, ...profile.providerOptions }),
        },
      },
    };
    await testProvider(testSettings, providerKind);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
