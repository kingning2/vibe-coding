import { useMemo } from 'react';
import { Button, Space, Tag, Typography } from 'antd';
import { CopyOutlined, PlayCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import { PageContainer, ProTable } from '@ant-design/pro-components';
import type { ProColumns } from '@ant-design/pro-components';
import type { DashboardData, Episode, OpenVideoOptions } from '../types';
import { formatDuration, platformColor, STATUS_META } from '../utils';
import { CopyButton } from '../components/CopyButton';
import { CoverThumb } from '../components/CoverThumb';

const { Text } = Typography;

type VideoSearchParams = {
  current?: number;
  pageSize?: number;
  keyword?: string;
  account?: string;
  platform?: string;
  status?: string;
} & Record<string, unknown>;

interface VideosPageProps {
  data: DashboardData;
  initialAccount?: string;
  initialPlatform?: string;
  loading: boolean;
  onRefresh: () => void;
  onOpenVideo: (video: Episode, opts?: OpenVideoOptions) => void;
}

export function VideosPage({
  data,
  initialAccount,
  initialPlatform,
  loading,
  onRefresh,
  onOpenVideo,
}: VideosPageProps) {
  const accountEnum = useMemo(() => {
    const map: Record<string, { text: string }> = {};
    data.accounts.forEach((a) => {
      map[a.slug] = { text: a.name };
    });
    return map;
  }, [data.accounts]);

  const platformEnum = useMemo(() => {
    const map: Record<string, { text: string }> = {};
    data.videos.forEach((v) => {
      v.publish.platforms.forEach((p) => {
        map[p.platform] = { text: p.platform };
      });
    });
    if (data.videos.some((v) => v.publish.firstComment)) {
      map['首评'] = { text: '首评（评论区置顶）' };
    }
    return map;
  }, [data.videos]);

  const statusEnum = useMemo(
    () => ({
      rendered: { text: '已出片' },
      ready: { text: '待渲染' },
      draft: { text: '仅脚本' },
    }),
    [],
  );

  const columns: ProColumns<Episode>[] = [
    {
      title: '关键词',
      dataIndex: 'keyword',
      hideInTable: true,
      fieldProps: { placeholder: '搜索视频标题 / 编号 / 期数 / 文案标题' },
    },
    {
      title: '发布平台',
      dataIndex: 'platform',
      hideInTable: true,
      valueEnum: platformEnum,
      fieldProps: { placeholder: '包含该平台文案或首评' },
    },
    {
      title: '视频',
      dataIndex: 'title',
      key: 'video',
      width: 345,
      hideInSearch: true,
      render: (_, record) => (
        <Space size={12} align="start">
          <CoverThumb src={record.coverUrl} alt={record.title} width={106} height={60} />
          <div className="video-cell">
            <div className="video-cell-title">{record.title}</div>
            <div className="video-cell-sub">
              {record.code || '—'} · {record.episodeId}
            </div>
            <Space size={[4, 4]} wrap style={{ marginTop: 4 }}>
              {record.publish.platforms.map((p) => (
                <Tag
                  key={p.platform}
                  color={platformColor(p.platform)}
                  style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}
                >
                  {p.platform}
                </Tag>
              ))}
              {record.publish.firstComment ? (
                <Tag color="gold" style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
                  首评
                </Tag>
              ) : null}
            </Space>
          </div>
        </Space>
      ),
    },
    {
      title: '账号',
      dataIndex: 'account',
      width: 150,
      valueEnum: accountEnum,
      render: (_, record) => (
        <Tag color="gold" style={{ marginInlineEnd: 0 }}>
          {record.accountName}
        </Tag>
      ),
    },
    {
      title: '时长',
      dataIndex: 'durationSec',
      width: 92,
      hideInSearch: true,
      sorter: (a, b) => a.durationSec - b.durationSec,
      render: (_, record) => formatDuration(record.durationSec),
    },
    {
      title: '规格',
      dataIndex: 'shotsCount',
      width: 150,
      hideInSearch: true,
      render: (_, record) => (
        <Text type="secondary">
          {record.shotsCount} 镜 / {record.captionsCount} 字幕
        </Text>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      valueEnum: statusEnum,
      render: (_, record) => {
        const meta = STATUS_META[record.status] || STATUS_META.draft;
        return (
          <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>
            {meta.text}
          </Tag>
        );
      },
    },
    {
      title: '操作',
      valueType: 'option',
      width: 262,
      fixed: 'right',
      render: (_, record) => (
        <Space size={4} wrap>
          <Button
            size="small"
            icon={<PlayCircleOutlined />}
            onClick={() => onOpenVideo(record, { tab: 'preview' })}
          >
            预览
          </Button>
          <Button
            size="small"
            type="primary"
            ghost
            icon={<CopyOutlined />}
            onClick={() => onOpenVideo(record, { tab: 'copy' })}
          >
            发布文案
          </Button>
          <CopyButton
            text={record.publish.firstComment}
            label="复制首评"
            successText="已复制首评"
            emptyTip="该期暂无首评"
          />
        </Space>
      ),
    },
  ];

  const request = async (params: VideoSearchParams) => {
    const keyword = String(params.keyword || '').trim().toLowerCase();
    const filtered = data.videos.filter((v) => {
      if (params.account && v.account !== params.account) return false;
      if (params.status && v.status !== params.status) return false;
      if (params.platform) {
        const hasPlatform =
          v.publish.platforms.some((p) => p.platform === params.platform) ||
          (params.platform === '首评' && Boolean(v.publish.firstComment));
        if (!hasPlatform) return false;
      }
      if (keyword) {
        const hay = [
          v.title,
          v.code,
          v.episodeId,
          v.accountName,
          ...v.publish.platforms.flatMap((p) => [p.title, p.platform]),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(keyword)) return false;
      }
      return true;
    });
    const current = Number(params.current || 1);
    const pageSize = Number(params.pageSize || 10);
    const start = (current - 1) * pageSize;
    return {
      data: filtered.slice(start, start + pageSize),
      success: true,
      total: filtered.length,
    };
  };

  return (
    <PageContainer
      title="全部视频"
      subTitle={`共 ${data.stats.videos} 期视频 · 已出片 ${data.stats.rendered} 期 · 共 ${data.stats.copyItems} 条可复制文案`}
      extra={
        <Button icon={<ReloadOutlined />} onClick={onRefresh} loading={loading}>
          刷新数据
        </Button>
      }
    >
      <ProTable<Episode>
        key={`${initialAccount || 'all'}-${initialPlatform || 'all'}`}
        rowKey="id"
        columns={columns}
        request={request}
        params={{ rev: data.generatedAt }}
        form={{
          initialValues: {
            ...(initialAccount ? { account: initialAccount } : {}),
            ...(initialPlatform ? { platform: initialPlatform } : {}),
          },
        }}
        search={{ labelWidth: 'auto', defaultCollapsed: false, span: 8 }}
        pagination={{ defaultPageSize: 10, showSizeChanger: true, showTotal: (total) => `共 ${total} 条` }}
        options={{ density: true, fullScreen: true, setting: true, reload: false }}
        scroll={{ x: 1050 }}
        headerTitle="视频列表"
      />
    </PageContainer>
  );
}
