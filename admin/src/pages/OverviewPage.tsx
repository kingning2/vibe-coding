import { Button, Space, Tag, Typography } from 'antd';
import {
  CheckCircleOutlined,
  CopyOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  TeamOutlined,
  VideoCameraOutlined,
} from '@ant-design/icons';
import { PageContainer, ProCard, StatisticCard } from '@ant-design/pro-components';
import type { DashboardData, Episode, OpenVideoOptions } from '../types';
import { formatBytes, formatDateTime, formatDuration, formatMinutes } from '../utils';
import { CopyButton } from '../components/CopyButton';
import { CoverThumb } from '../components/CoverThumb';

const { Text } = Typography;

interface OverviewPageProps {
  data: DashboardData;
  loading: boolean;
  onRefresh: () => void;
  onNavigate: (to: string) => void;
  onOpenVideo: (video: Episode, opts?: OpenVideoOptions) => void;
}

export function OverviewPage({ data, loading, onRefresh, onNavigate, onOpenVideo }: OverviewPageProps) {
  const { accounts, videos, stats } = data;
  const recentVideos = videos.slice(0, 4);

  return (
    <PageContainer
      title="概览"
      subTitle={`数据扫描于 ${formatDateTime(data.generatedAt)}`}
      extra={
        <Button icon={<ReloadOutlined />} onClick={onRefresh} loading={loading}>
          刷新数据
        </Button>
      }
    >
      <div className="stat-grid">
        <StatisticCard
          className="stat-card"
          statistic={{
            title: '账号总数',
            value: stats.accounts,
            icon: (
              <div className="stat-icon">
                <TeamOutlined />
              </div>
            ),
            description: <span className="stat-desc">已接入矩阵账号</span>,
          }}
        />
        <StatisticCard
          className="stat-card"
          statistic={{
            title: '视频总数',
            value: stats.videos,
            icon: (
              <div className="stat-icon">
                <VideoCameraOutlined />
              </div>
            ),
            description: (
              <span className="stat-desc">
                已出片 {stats.rendered} 期 · 其他 {Math.max(0, stats.videos - stats.rendered)} 期
              </span>
            ),
          }}
        />
        <StatisticCard
          className="stat-card"
          statistic={{
            title: '可复制文案',
            value: stats.copyItems,
            icon: (
              <div className="stat-icon">
                <CopyOutlined />
              </div>
            ),
            description: (
              <span className="stat-desc">
                平台文案 {stats.platformCopies} 条 · 首评 {stats.firstComments} 条
              </span>
            ),
          }}
        />
        <StatisticCard
          className="stat-card"
          statistic={{
            title: '累计时长',
            value: formatMinutes(stats.totalDurationSec),
            icon: (
              <div className="stat-icon">
                <CheckCircleOutlined />
              </div>
            ),
            description: <span className="stat-desc">成片合计 {formatBytes(stats.totalVideoBytes)}</span>,
          }}
        />
      </div>

      <div className="overview-columns">
        <ProCard
          className="panel-card overview-panel"
          title="账号一览"
          extra={
            <Button type="link" size="small" onClick={() => onNavigate('/accounts')}>
              全部账号
            </Button>
          }
        >
          <div className="account-grid">
            {accounts.map((account) => {
              const accent = account.palette.accent || '#F5A524';
              return (
                <ProCard
                  key={account.slug}
                  className="account-card"
                  bordered
                  style={{ borderTop: `3px solid ${accent}` }}
                >
                  <div className="account-card-head">
                    {account.fixedAssets.character.previewUrl ? (
                      <img
                        className="account-avatar account-avatar-img"
                        src={account.fixedAssets.character.previewUrl}
                        alt={account.name}
                      />
                    ) : (
                      <div
                        className="account-avatar account-avatar-text"
                        style={{ background: accent }}
                      >
                        {account.typeName.slice(0, 1)}
                      </div>
                    )}
                    <div className="account-card-title">
                      <div className="account-name">{account.name}</div>
                      <div className="account-slug">{account.slug}</div>
                    </div>
                  </div>
                  <div className="account-tagline">{account.tagline || '—'}</div>
                  <Space size={[4, 4]} wrap className="account-platforms">
                    {account.platforms.map((p) => (
                      <Tag key={p} style={{ marginInlineEnd: 0 }}>
                        {p}
                      </Tag>
                    ))}
                  </Space>
                  <div className="account-metrics">
                    <div>
                      <b>{account.counts.episodes}</b>
                      <span>期视频</span>
                    </div>
                    <div>
                      <b>{account.counts.rendered}</b>
                      <span>已出片</span>
                    </div>
                    <div>
                      <b>{account.counts.copyItems}</b>
                      <span>条文案</span>
                    </div>
                  </div>
                  <Space size={8} wrap style={{ marginTop: 14 }}>
                    <Button
                      size="small"
                      type="primary"
                      onClick={() => onNavigate(`/videos?account=${account.slug}`)}
                    >
                      查看视频
                    </Button>
                    <Button size="small" onClick={() => onNavigate(`/copy?account=${account.slug}`)}>
                      发布文案
                    </Button>
                  </Space>
                </ProCard>
              );
            })}
          </div>
        </ProCard>

        <ProCard
          className="panel-card overview-panel"
          title="最近视频"
          extra={
            <Button type="link" size="small" onClick={() => onNavigate('/videos')}>
              全部视频
            </Button>
          }
        >
          {recentVideos.length ? (
            <div className="recent-list">
              {recentVideos.map((video) => (
                <div className="recent-item" key={video.id}>
                  <CoverThumb src={video.coverUrl} alt={video.title} width={112} height={63} />
                  <div className="recent-main">
                    <div className="recent-title">{video.title}</div>
                    <div className="recent-sub">
                      <Tag color="gold" style={{ marginInlineEnd: 4 }}>
                        {video.accountName}
                      </Tag>
                      <Text type="secondary">
                        {video.episodeId} · {formatDuration(video.durationSec)} · {video.publish.platforms.length}{' '}
                        个平台文案{video.publish.firstComment ? ' + 首评' : ''}
                      </Text>
                    </div>
                    <Space size={6} wrap>
                      <Button
                        size="small"
                        icon={<PlayCircleOutlined />}
                        onClick={() => onOpenVideo(video, { tab: 'preview' })}
                      >
                        预览
                      </Button>
                      <Button
                        size="small"
                        type="primary"
                        ghost
                        icon={<CopyOutlined />}
                        onClick={() => onOpenVideo(video, { tab: 'copy' })}
                      >
                        发布文案
                      </Button>
                      <CopyButton
                        text={video.publish.firstComment}
                        label="复制首评"
                        successText="已复制首评"
                        emptyTip="该期暂无首评"
                      />
                    </Space>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Text type="secondary">还没有视频数据</Text>
          )}
        </ProCard>
      </div>
    </PageContainer>
  );
}
