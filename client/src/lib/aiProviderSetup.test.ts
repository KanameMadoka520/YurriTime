import { describe, expect, it } from "vitest";
import {
  AI_PROVIDER_SETUP_PRESETS,
  buildAiProviderPresetFormPatch,
  buildAiProviderSetupHint,
  formatAiProviderConnectionTestPlanMarkdown,
  formatAiProviderSetupHintJson,
  formatAiProviderSetupHintMarkdown,
  formatAiProviderTroubleshootingPrompt,
  getAiProviderSetupBlockingMessage,
  parseAiExtraHeadersInput,
  parseAiTemperatureInput,
  summarizeAiProviderValidationChecks,
  validateAiConfigPreflight,
  validateAiConfigTextLimits,
} from "./aiProviderSetup";

describe("aiProviderSetup", () => {
  it("provides presets for mainstream hosted, compatible, and local protocols", () => {
    expect(
      AI_PROVIDER_SETUP_PRESETS.map(preset => preset.providerType)
    ).toEqual(
      expect.arrayContaining([
        "openai-responses",
        "openai-chat-completions",
        "openai-completions",
        "openai-compatible-chat",
        "anthropic-messages",
        "ollama-chat",
        "ollama-openai-chat",
      ])
    );
    expect(AI_PROVIDER_SETUP_PRESETS.map(preset => preset.label)).toEqual(
      expect.arrayContaining([
        "Ollama Host",
        "Ollama v1",
        "Ollama v1 Host",
        "LM Studio Host",
        "vLLM",
        "OpenAI Legacy",
      ])
    );

    const anthropicPreset = AI_PROVIDER_SETUP_PRESETS.find(
      preset => preset.providerType === "anthropic-messages"
    );
    expect(anthropicPreset?.anthropicVersion).toBe("2023-06-01");
    expect(
      buildAiProviderSetupHint({
        providerType: "anthropic-messages",
        baseUrl: anthropicPreset?.baseUrl ?? "",
        model: anthropicPreset?.model ?? "",
        apiKey: "sk-ant",
        anthropicVersion: anthropicPreset?.anthropicVersion,
      }).validationStatus
    ).toBe("ready");
  });

  it("builds preset form patches without leaking stale extra headers", () => {
    const ollamaPreset = AI_PROVIDER_SETUP_PRESETS.find(
      preset => preset.providerType === "ollama-chat"
    );
    const anthropicPreset = AI_PROVIDER_SETUP_PRESETS.find(
      preset => preset.providerType === "anthropic-messages"
    );

    expect(buildAiProviderPresetFormPatch(ollamaPreset!)).toMatchObject({
      providerType: "ollama-chat",
      extraHeadersJson: "",
      anthropicVersion: "",
    });
    expect(buildAiProviderPresetFormPatch(anthropicPreset!)).toMatchObject({
      providerType: "anthropic-messages",
      extraHeadersJson: "",
      anthropicVersion: "2023-06-01",
    });
  });

  it("parses AI temperature within the server-supported range", () => {
    expect(parseAiTemperatureInput("0.2")).toEqual({ ok: true, value: 0.2 });
    expect(parseAiTemperatureInput(" 2 ")).toEqual({ ok: true, value: 2 });
    expect(parseAiTemperatureInput("hot")).toEqual({
      ok: false,
      error: "温度必须是数字",
    });
    expect(parseAiTemperatureInput("-0.1")).toEqual({
      ok: false,
      error: "温度需要在 0 到 2 之间",
    });
    expect(parseAiTemperatureInput("2.1")).toEqual({
      ok: false,
      error: "温度需要在 0 到 2 之间",
    });
  });

  it("parses extra headers JSON before sending config to the server", () => {
    expect(parseAiExtraHeadersInput("")).toEqual({ ok: true, headers: {} });
    expect(
      parseAiExtraHeadersInput(
        '{"HTTP-Referer":"http://localhost:18899","X-Retry":2}'
      )
    ).toEqual({
      ok: true,
      headers: {
        "HTTP-Referer": "http://localhost:18899",
        "X-Retry": "2",
      },
    });
    expect(parseAiExtraHeadersInput("[]")).toEqual({
      ok: false,
      error: "额外 Headers JSON 必须是对象",
    });
    expect(parseAiExtraHeadersInput("{bad")).toMatchObject({
      ok: false,
      error: expect.stringContaining("额外 Headers JSON 解析失败"),
    });
    expect(parseAiExtraHeadersInput('{"Bad Header":"x"}')).toEqual({
      ok: false,
      error: "额外 Header 名称非法: Bad Header",
    });
    expect(parseAiExtraHeadersInput('{"X-Test":"a\\nb"}')).toEqual({
      ok: false,
      error: "额外 Header 值不能包含换行: X-Test",
    });
    expect(parseAiExtraHeadersInput('{"Host":"evil.example"}')).toEqual({
      ok: false,
      error: "额外 Header 不允许手动配置: Host",
    });
  });

  it("validates AI config text limits before server submission", () => {
    expect(
      validateAiConfigTextLimits({
        providerLabel: "OpenAI",
        baseUrl: "https://api.openai.com/v1",
        apiKey: "sk-test",
        model: "gpt-4o-mini",
        anthropicVersion: "2023-06-01",
        extraHeadersJson: "",
        systemPrompt: "中文输出",
      })
    ).toEqual([]);

    expect(
      validateAiConfigTextLimits({
        providerLabel: "x".repeat(65),
        baseUrl: "https://example.com",
        apiKey: "k",
        model: "m".repeat(129),
        anthropicVersion: "2023-06-01",
        extraHeadersJson: "{}",
        systemPrompt: "s".repeat(4001),
      })
    ).toEqual([
      "Provider 标签 不能超过 64 个字符",
      "模型名 不能超过 128 个字符",
      "附加系统提示词 不能超过 4000 个字符",
    ]);
  });

  it("runs AI config preflight checks in the same order as submit actions", () => {
    expect(
      validateAiConfigPreflight({
        providerLabel: "OpenAI",
        baseUrl: "https://api.openai.com/v1",
        apiKey: "sk-test",
        model: "gpt-4o-mini",
        anthropicVersion: "2023-06-01",
        extraHeadersJson: '{"X-Test":1}',
        systemPrompt: "中文输出",
        temperature: "0.3",
      })
    ).toEqual({
      ok: true,
      temperature: 0.3,
      extraHeaders: {
        "X-Test": "1",
      },
    });

    expect(
      validateAiConfigPreflight({
        providerLabel: "x".repeat(65),
        baseUrl: "https://api.openai.com/v1",
        apiKey: "sk-test",
        model: "gpt-4o-mini",
        anthropicVersion: "2023-06-01",
        extraHeadersJson: "{bad",
        systemPrompt: "",
        temperature: "hot",
      })
    ).toEqual({
      ok: false,
      error: "Provider 标签 不能超过 64 个字符",
    });
  });

  it("builds endpoint previews for mainstream provider protocols", () => {
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-responses",
        baseUrl: "https://api.openai.com/v1",
      })
    ).toMatchObject({
      label: "OpenAI Responses",
      endpointPreview: "https://api.openai.com/v1/responses",
      apiKeyRequirement: "required",
    });
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-chat-completions",
        baseUrl: "https://api.openai.com/v1",
      }).endpointPreview
    ).toBe("https://api.openai.com/v1/chat/completions");
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-completions",
        baseUrl: "https://api.openai.com/v1",
      }).cautions
    ).toContain("这是旧协议，不推荐作为新配置首选");
    expect(
      buildAiProviderSetupHint({
        providerType: "anthropic-messages",
        baseUrl: "https://api.anthropic.com",
      })
    ).toMatchObject({
      endpointPreview: "https://api.anthropic.com/v1/messages",
      apiKeyRequirement: "required",
    });
  });

  it("separates native Ollama chat from OpenAI-compatible Ollama chat", () => {
    expect(
      buildAiProviderSetupHint({
        providerType: "ollama-chat",
        baseUrl: "http://127.0.0.1:11434",
      })
    ).toMatchObject({
      endpointPreview: "http://127.0.0.1:11434/api/chat",
      apiKeyRequirement: "not-needed",
      networkScope: "local",
      networkScopeLabel: "本地推理",
      cautions: ["Base URL 通常填写 http://127.0.0.1:11434，不要额外加 /v1"],
    });
    expect(
      buildAiProviderSetupHint({
        providerType: "ollama-openai-chat",
        baseUrl: "http://127.0.0.1:11434/v1",
      })
    ).toMatchObject({
      endpointPreview: "http://127.0.0.1:11434/v1/chat/completions",
      apiKeyRequirement: "not-needed",
      networkScope: "local",
    });
  });

  it("classifies provider privacy scope and builds safe setup checklist", () => {
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-responses",
        baseUrl: "https://api.openai.com/v1",
      })
    ).toMatchObject({
      networkScope: "hosted",
      networkScopeLabel: "托管云服务",
      privacyNote: expect.stringContaining("云端"),
    });

    const gatewayHint = buildAiProviderSetupHint({
      providerType: "openai-compatible-chat",
      baseUrl: "https://gateway.example.com/v1",
    });
    expect(gatewayHint.networkScope).toBe("gateway");
    expect(gatewayHint.setupChecklist.map(item => item.key)).toContain(
      "privacy"
    );

    expect(
      buildAiProviderSetupHint({
        providerType: "openai-compatible-chat",
        baseUrl: "http://localhost:1234/v1",
      })
    ).toMatchObject({
      networkScope: "local",
      privacyNote: expect.stringContaining("本机"),
    });
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-compatible-chat",
        baseUrl: "http://localhost:1234/v1",
      }).setupChecklist
    ).toContainEqual(
      expect.objectContaining({
        key: "docker-loopback",
        detail: expect.stringContaining("Docker / Debian 容器"),
      })
    );
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-compatible-chat",
        baseUrl: "http://host.docker.internal:1234/v1",
      })
    ).toMatchObject({
      networkScope: "local",
      networkScopeLabel: "本地推理",
    });
  });

  it("validates required provider fields before connection tests", () => {
    const actionHint = buildAiProviderSetupHint({
      providerType: "openai-responses",
      baseUrl: "api.openai.com/v1",
      model: "",
      apiKey: "",
    });

    expect(actionHint).toMatchObject({
      validationStatus: "action",
      validationChecks: expect.arrayContaining([
        expect.objectContaining({
          key: "base-url",
          status: "action",
        }),
        expect.objectContaining({
          key: "model",
          status: "action",
        }),
        expect.objectContaining({
          key: "api-key",
          status: "action",
        }),
      ]),
    });
    expect(getAiProviderSetupBlockingMessage(actionHint)).toContain(
      "Base URL 需处理"
    );

    expect(
      getAiProviderSetupBlockingMessage(
        buildAiProviderSetupHint({
          providerType: "openai-responses",
          baseUrl: "https://api.openai.com/v1",
          model: "gpt-4o-mini",
          apiKey: "sk-test",
        })
      )
    ).toBeNull();
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-responses",
        baseUrl: "https://api.openai.com/v1",
        model: "gpt-4o-mini",
        apiKey: "sk-test",
      }).validationStatus
    ).toBe("ready");
  });

  it("warns when local or no-key providers retain API keys", () => {
    expect(
      buildAiProviderSetupHint({
        providerType: "ollama-chat",
        baseUrl: "http://127.0.0.1:11434",
        model: "qwen2.5:14b-instruct",
        apiKey: "sk-old",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "unused-api-key",
        status: "warning",
      })
    );

    expect(
      buildAiProviderSetupHint({
        providerType: "openai-compatible-chat",
        baseUrl: "http://localhost:1234/v1",
        model: "local-model",
        apiKey: "sk-local",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "local-optional-api-key",
        status: "warning",
      })
    );
  });

  it("warns about likely model and protocol mismatches", () => {
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-completions",
        baseUrl: "https://api.openai.com/v1",
        model: "gpt-4o-mini",
        apiKey: "sk-test",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "model-protocol-mismatch",
        status: "warning",
      })
    );

    expect(
      buildAiProviderSetupHint({
        providerType: "openai-responses",
        baseUrl: "https://api.openai.com/v1",
        model: "gpt-3.5-turbo-instruct",
        apiKey: "sk-test",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "model-protocol-mismatch",
        status: "warning",
      })
    );

    expect(
      buildAiProviderSetupHint({
        providerType: "anthropic-messages",
        baseUrl: "https://api.anthropic.com",
        model: "gpt-4o-mini",
        apiKey: "sk-ant",
        anthropicVersion: "2023-06-01",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "anthropic-model-name",
        status: "warning",
      })
    );
  });

  it("warns when Base URL uses a bind-all host address", () => {
    expect(
      buildAiProviderSetupHint({
        providerType: "ollama-chat",
        baseUrl: "http://0.0.0.0:11434",
        model: "qwen2.5:14b-instruct",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "bind-all-base-url",
        status: "warning",
      })
    );
  });

  it("flags unsafe Base URL structures before submit", () => {
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-responses",
        baseUrl: "https://user:pass@api.openai.com/v1?debug=true",
        model: "gpt-4o-mini",
        apiKey: "sk-test",
      }).validationChecks
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: "base-url-credentials",
          status: "action",
        }),
        expect.objectContaining({
          key: "base-url-query",
          status: "action",
        }),
      ])
    );
  });

  it("formats a provider setup diagnostic report without secrets", () => {
    const hint = buildAiProviderSetupHint({
      providerType: "openai-responses",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
      apiKey: "sk-secret-should-not-appear",
    });
    const markdown = formatAiProviderSetupHintMarkdown(hint);

    expect(markdown).toContain("# YurriTime AI Provider 配置诊断");
    expect(markdown).toContain("- 类型：OpenAI Responses");
    expect(markdown).toContain(
      "- 端点预览：https://api.openai.com/v1/responses"
    );
    expect(markdown).toContain("- API Key：必填");
    expect(markdown).toContain("## 模型示例");
    expect(markdown).toContain("- gpt-4o-mini");
    expect(markdown).toContain("## 校验项");
    expect(markdown).toContain("校验统计：3 通过 / 0 提醒 / 0 需处理");
    expect(markdown).not.toContain("sk-secret-should-not-appear");
  });

  it("formats a sanitized JSON provider diagnostic summary", () => {
    const hint = buildAiProviderSetupHint({
      providerType: "ollama-chat",
      baseUrl: "http://127.0.0.1:11434/v1",
      model: "qwen2.5:14b-instruct",
      apiKey: "sk-local-secret",
    });
    const parsed = JSON.parse(formatAiProviderSetupHintJson(hint));

    expect(parsed).toMatchObject({
      schema: "yurritime.aiProviderSetup.v1",
      provider: {
        label: "Ollama Chat",
        providerType: "ollama-chat",
        networkScope: "local",
      },
      validation: {
        status: "warning",
        summary: {
          warning: 2,
        },
      },
    });
    expect(
      summarizeAiProviderValidationChecks(hint.validationChecks)
    ).toMatchObject({
      ok: expect.any(Number),
      warning: 2,
      action: 0,
      total: hint.validationChecks.length,
    });
    expect(formatAiProviderSetupHintJson(hint)).not.toContain(
      "sk-local-secret"
    );
  });

  it("formats a sanitized provider connection test plan", () => {
    const hint = buildAiProviderSetupHint({
      providerType: "anthropic-messages",
      baseUrl: "https://api.anthropic.com",
      model: "claude-3-5-haiku-latest",
      apiKey: "sk-ant-secret",
      anthropicVersion: "2023-06-01",
    });
    const plan = formatAiProviderConnectionTestPlanMarkdown(hint);

    expect(plan).toContain("# YurriTime AI Provider 安全测试计划");
    expect(plan).toContain("- Provider：Anthropic Messages");
    expect(plan).toContain("- 端点：https://api.anthropic.com/v1/messages");
    expect(plan).toContain("- 模型：claude-3-5-haiku-latest");
    expect(plan).toContain("- x-api-key: <ANTHROPIC_API_KEY>");
    expect(plan).toContain("curl -X POST 'https://api.anthropic.com/v1/messages'");
    expect(plan).toContain("--data @yurritime-provider-test.json");
    expect(plan).toContain('"max_tokens": 64');
    expect(plan).toContain("Docker / Debian 容器");
    expect(plan).not.toContain("sk-ant-secret");
  });

  it("formats an AI troubleshooting prompt for provider setup", () => {
    const hint = buildAiProviderSetupHint({
      providerType: "ollama-openai-chat",
      baseUrl: "http://127.0.0.1:11434",
      model: "qwen2.5:14b-instruct",
    });
    const prompt = formatAiProviderTroubleshootingPrompt(hint);

    expect(prompt).toContain("YurriTime 本地 AI Provider 配置排查助手");
    expect(prompt).toContain("不要要求用户暴露 API Key");
    expect(prompt).toContain("本地 Ollama / LM Studio / vLLM");
    expect(prompt).toContain("# YurriTime AI Provider 配置诊断");
    expect(prompt).toContain("Ollama OpenAI-Compatible Chat");
  });

  it("warns about legacy and protocol-specific base URL mismatches", () => {
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-completions",
        baseUrl: "https://api.openai.com/v1",
        model: "gpt-3.5-turbo-instruct",
        apiKey: "sk-test",
      })
    ).toMatchObject({
      validationStatus: "warning",
      validationChecks: expect.arrayContaining([
        expect.objectContaining({
          key: "legacy-completions",
          status: "warning",
        }),
      ]),
    });
    expect(
      buildAiProviderSetupHint({
        providerType: "ollama-chat",
        baseUrl: "http://127.0.0.1:11434/v1",
        model: "qwen2.5:14b-instruct",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "ollama-native-base-url",
        status: "warning",
      })
    );
    expect(
      buildAiProviderSetupHint({
        providerType: "ollama-openai-chat",
        baseUrl: "http://127.0.0.1:11434",
        model: "qwen2.5:14b-instruct",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "ollama-openai-base-url",
        status: "warning",
      })
    );
    expect(
      buildAiProviderSetupHint({
        providerType: "ollama-chat",
        baseUrl: "http://gateway.example.com",
        model: "qwen2.5:14b-instruct",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "ollama-network-scope",
        status: "warning",
      })
    );
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-responses",
        baseUrl: "http://api.openai.com/v1",
        model: "gpt-4o-mini",
        apiKey: "sk-test",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "hosted-https",
        status: "warning",
      })
    );
    expect(
      buildAiProviderSetupHint({
        providerType: "anthropic-messages",
        baseUrl: "https://api.anthropic.com",
        model: "claude-3-5-haiku-latest",
        apiKey: "sk-ant",
        anthropicVersion: "",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "anthropic-version",
        status: "action",
      })
    );
  });

  it("warns when the base URL already contains another protocol endpoint", () => {
    expect(
      buildAiProviderSetupHint({
        providerType: "openai-responses",
        baseUrl: "https://api.openai.com/v1/chat/completions",
        model: "gpt-4o-mini",
        apiKey: "sk-test",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "base-url-endpoint-mismatch",
        status: "warning",
      })
    );

    expect(
      buildAiProviderSetupHint({
        providerType: "anthropic-messages",
        baseUrl: "https://api.anthropic.com/v1/responses",
        model: "claude-3-5-haiku-latest",
        apiKey: "sk-ant",
        anthropicVersion: "2023-06-01",
      }).validationChecks
    ).toContainEqual(
      expect.objectContaining({
        key: "base-url-endpoint-mismatch",
        status: "warning",
      })
    );

    expect(
      buildAiProviderSetupHint({
        providerType: "openai-chat-completions",
        baseUrl: "https://api.openai.com/v1/chat/completions",
        model: "gpt-4o-mini",
        apiKey: "sk-test",
      }).validationChecks
    ).not.toContainEqual(
      expect.objectContaining({
        key: "base-url-endpoint-mismatch",
      })
    );
  });
});
