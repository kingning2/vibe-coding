import { useEffect, useState } from 'react';
import { Descriptions, Drawer, Empty, Space, Tabs, Tag, Typography } from 'antd';
import type { DetailTab, Episode } from '../types';
import { formatBytes, formatDateTime, formatDuration, STATUS_META } from '../utils';
import { CopyButton } from './CopyButton';
import { CopyPanel } from './CopyPanel';

const { Text } = Typography;

interface VideoDetailDrawerProps {
  video: Episode | null;
  open: boolean;
  onClose: () => void;
  initialTab?: DetailTab;
  initialPlatform?: string;
}

export function VideoDetailDrawer({
  video,
  open,
  onClose,
  initialTab = 'preview',
  initialPlatform,
}: VideoDetailDrawerProps) {
  const [tab, setTab] = useState<DetailTab>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab, video?.id]);

  if (!video) return null;
  const status = STATUS_META[video.status] || STATUS_META.draft;

  const infoItems = [
    { key: 'account', label: '账号', children: video.accountName },
    { key: 'episode', label: '期数', children: video.episodeId },
    { key: 'code', label: '全局标题', children: video.code || '—' },
    {
      key: 'duration',
      label: '时长',
      children: `${formatDuration(video.durationSec)}（${video.durationSec.toFixed(2)}s）`,
    },
    {
      key: 'canvas',
      label: '画布',
      children: `${video.width}×${video.height} @ ${video.fps}fps`,
    },
    {
      key: 'shots',
      label: '镜头',
      children: `${video.shotsCount} 镜（动漫 ${video.animeShots} / 信息屏 ${video.infoShots}）`,
    },
    { key: 'captions', label: '字幕', children: `${video.captionsCount} 条` },
    { key: 'size', label: '成片大小', children: video.videoSize ? formatBytes(video.videoSize) : '—' },
    { key: 'updated', label: '最近更新', children: formatDateTime(video.updatedAt) },
    {
      key: 'publish',
      label: '发布文案',
      children: `${video.publish.platforms.length} 个平台${video.publish.firstComment ? ' + 首评' : ''}`,
    },
    {
      key: 'scriptPath',
      label: '脚本路径',
      span: 2,
      children: (
        <Text code copyable>
          {video.paths.script}
        </Text>
      ),
    },
    {
      key: 'videoPath',
      label: '成片路径',
      span: 2,
      children: video.paths.video ? (
        <Text code copyable>
          {video.paths.video}
        </Text>
      ) : (
        '尚未渲染'
      ),
    },
  ];

  const tabItems = [
    {
      key: 'preview',
      label: '视频预览',
      children: (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          {video.videoUrl ? (
            <div className="video-wrap">
              <video
                key={video.videoUrl}
                className="video-player"
                controls
                playsInline
                preload="metadata"
                poster={video.coverUrl}
                src={video.videoUrl}
              />
            </div>
          ) : (
            <Empty description="该期还没有渲染成片（out/final.mp4 不存在）" />
          )}
          <Descriptions column={2} size="small" bordered items={infoItems} />
        </Space>
      ),
    },
    {
      key: 'copy',
      label: '发布文案',
      children: <CopyPanel video={video} initialPlatform={initialPlatform} />,
    },
    {
      key: 'script',
      label: '口播脚本',
      children: (
        <div>
          <div className="script-toolbar">
            <Space size={8} wrap>
              <Text type="secondary">{video.paths.script}</Text>
              <CopyButton
                text={video.scriptMarkdown}
                label="复制口播脚本"
                successText="已复制口播脚本"
              />
            </Space>
          </div>
          <pre className="script-pre">{video.scriptMarkdown || '暂无 script.md 内容'}</pre>
        </div>
      ),
    },
  ];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="min(940px, 96vw)"
      destroyOnClose
      title={
        <div className="drawer-title">
          <div className="drawer-title-main">{video.title}</div>
          <Space size={6} wrap style={{ marginTop: 6 }}>
            <Tag color="gold" style={{ marginInlineEnd: 0 }}>
              {video.accountName}
            </Tag>
            <Tag style={{ marginInlineEnd: 0 }}>{video.episodeId}</Tag>
            {video.code ? (
              <Tag color="blue" style={{ marginInlineEnd: 0 }}>
                {video.code}
              </Tag>
            ) : null}
            <Tag color={status.color} style={{ marginInlineEnd: 0 }}>
              {status.text}
            </Tag>
          </Space>
        </div>
      }
    >
      <Tabs activeKey={tab} onChange={(k) => setTab(k as DetailTab)} items={tabItems} />
    </Drawer>
  );
}
