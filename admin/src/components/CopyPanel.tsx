import { Empty, Space, Tabs, Tag, Typography } from 'antd';
import type { Episode, PlatformCopy } from '../types';
import { CopyButton } from './CopyButton';

const { Text } = Typography;

interface CopyPanelProps {
  video: Episode;
  initialPlatform?: string;
}

export function CopyPanel({ video, initialPlatform }: CopyPanelProps) {
  const { platforms, firstComment } = video.publish;
  if (!platforms.length && !firstComment) {
    return <Empty description="该期 script.md 尚未生成平台发布文案与首评" />;
  }

  const items = platforms.map((p) => ({
    key: p.platform,
    label: p.platform,
    children: <PlatformBlock item={p} />,
  }));
  if (firstComment) {
    items.push({
      key: '首评',
      label: '首评（置顶）',
      children: <FirstCommentBlock text={firstComment} />,
    });
  }
  const defaultKey =
    initialPlatform && items.some((i) => i.key === initialPlatform) ? initialPlatform : items[0]?.key;

  return <Tabs key={`${video.id}-${defaultKey}`} defaultActiveKey={defaultKey} items={items} />;
}

function PlatformBlock({ item }: { item: PlatformCopy }) {
  const allText = [item.title, item.body, item.tagsText].filter(Boolean).join('\n\n');
  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <div className="copy-block">
        <div className="copy-block-head">
          <Text strong>标题</Text>
          <CopyButton text={item.title} label="复制标题" successText="已复制标题" />
        </div>
        <div className="copy-block-value copy-title">{item.title || '—'}</div>
      </div>

      <div className="copy-block">
        <div className="copy-block-head">
          <Text strong>正文</Text>
          <CopyButton text={item.body} label="复制正文" successText="已复制正文" />
        </div>
        <div className="copy-block-value copy-body">{item.body || '—'}</div>
      </div>

      <div className="copy-block">
        <div className="copy-block-head">
          <Text strong>标签</Text>
          <Space size={6} wrap>
            <CopyButton text={item.tagsText} label="复制标签" successText="已复制标签" />
            <CopyButton
              text={allText}
              label="复制全套"
              type="primary"
              successText="已复制标题 + 正文 + 标签"
            />
          </Space>
        </div>
        <Space size={[6, 6]} wrap>
          {item.tags.length ? (
            item.tags.map((t) => (
              <Tag key={t} color="gold" style={{ marginInlineEnd: 0 }}>
                {t}
              </Tag>
            ))
          ) : (
            <Text type="secondary">—</Text>
          )}
        </Space>
      </div>
    </Space>
  );
}

function FirstCommentBlock({ text }: { text: string }) {
  return (
    <div className="copy-block">
      <div className="copy-block-head">
        <div>
          <Text strong>首评（发布后置顶）</Text>
          <div className="copy-hint">视频发完后发在评论区并置顶，可直接整段复制</div>
        </div>
        <CopyButton text={text} label="复制首评" type="primary" successText="已复制首评" />
      </div>
      <div className="copy-block-value copy-body">{text}</div>
    </div>
  );
}
