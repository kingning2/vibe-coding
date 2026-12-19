import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ArkRuntimeClient } from '@volcengine/ark-runtime';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_MODEL = 'doubao-seedream-5-0-flash';
const DEFAULT_BASE_URL = 'https://ark.cn-beijing.volces.com/api/plan/v3';

function loadDotEnv() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    process.loadEnvFile(envPath);
  } catch {
    // 忽略损坏的 .env，后面会按缺少 Key 给出明确报错
  }
}

export async function generateImage({
  prompt,
  out,
  model,
  size = '1024x1024',
  seed,
  image,
  watermark = false,
  apiKey,
  baseURL,
} = {}) {
  if (!prompt || !String(prompt).trim()) {
    throw new Error('generateImage: 缺少 prompt');
  }
  if (!out) {
    throw new Error('generateImage: 缺少输出路径 out');
  }

  loadDotEnv();
  const key = apiKey || process.env.ARK_API_KEY;
  if (!key) {
    throw new Error(
      '缺少火山方舟 API Key：请设置环境变量 ARK_API_KEY（或在项目根目录 .env 中配置）',
    );
  }

  const resolvedBaseURL = baseURL || process.env.ARK_BASE_URL || DEFAULT_BASE_URL;
  const client = ArkRuntimeClient.withApiKey(key, { baseURL: resolvedBaseURL });
  const resolvedModel = model || process.env.ARK_IMAGE_MODEL || DEFAULT_MODEL;
  const ext = path.extname(out).toLowerCase();
  const outputFormat = ext === '.jpg' || ext === '.jpeg' ? 'jpeg' : 'png';

  const request = {
    model: resolvedModel,
    prompt: String(prompt),
    size,
    response_format: 'url',
    output_format: outputFormat,
    watermark,
  };
  if (seed !== undefined) request.seed = Number(seed);
  if (image !== undefined) request.image = image;

  const res = await client.generateImages(request);
  const item = res.data?.[0];
  if (!item) {
    throw new Error(`火山方舟未返回图片数据：${JSON.stringify(res).slice(0, 500)}`);
  }

  let buf;
  if (item.b64_json) {
    buf = Buffer.from(item.b64_json, 'base64');
  } else if (item.url) {
    const response = await fetch(item.url);
    if (!response.ok) {
      throw new Error(`下载生成的图片失败：HTTP ${response.status}`);
    }
    buf = Buffer.from(await response.arrayBuffer());
  } else {
    throw new Error('火山方舟返回中没有 b64_json 或 url');
  }

  const outputPath = path.resolve(ROOT_DIR, out);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, buf);

  return {
    file: outputPath,
    url: item.url,
    prompt: String(prompt),
    model: resolvedModel,
    size: item.size ?? size,
  };
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) {
      if (!args.prompt) args.prompt = token;
      continue;
    }
    const key = token.slice(2);
    const eq = key.indexOf('=');
    if (eq !== -1) {
      args[key.slice(0, eq)] = key.slice(eq + 1);
      continue;
    }
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) {
      args[key] = true;
      continue;
    }
    args[key] = next;
    i += 1;
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.prompt || !args.out) {
    console.error(
      '用法: node scripts/generate-image.mjs --prompt "<提示词>" --out <输出路径> [--model <模型>] [--size 1024x1024] [--seed <数字>] [--image <参考图URL或base64>] [--watermark]',
    );
    process.exitCode = 1;
    return;
  }

  const result = await generateImage({
    prompt: args.prompt,
    out: args.out,
    model: args.model,
    size: args.size,
    seed: args.seed,
    image: args.image,
    watermark: Boolean(args.watermark),
  });
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  });
}
