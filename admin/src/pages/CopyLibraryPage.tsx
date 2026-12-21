import { useMemo } from 'react';
import { Button, Space, Tag, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { PageContainer, ProTable } from '@ant-design/pro-components';
import type { ProColumns } from '@ant-design/pro-components';
import type { DashboardData, Episode, OpenVideoOptions } from '../types';
import { platformColor } from '../utils';
import { CopyButton } from '../components/CopyButton';

const { Text, Paragraph } = Typography;

interface CopyRow {
  id: string;
  kind: 'platform' | 'firstComment';
  account: string;
  accountName: string;
  episodeId: string;
  videoTitle: string;
  videoCode: string;
  platform: string;
  title: string;
  body: string;
  tags: string[];
  tagsText: string;
  fullText: string;
  updatedAt: string;
  video: Episode;
}

type CopySearchParams = {
  current?: number;
  pageSize?: number;
  keyword?: string;
  account?: string;
  platform?: string;
} & Record<string, unknown>;

interface CopyLibraryPageProps {
  data: DashboardData;
  initialAccount?: string;
  initialPlatform?: string;
  loading: boolean;
  onRefresh: () => void;
  onOpenVideo: (video: Episode, opts?: OpenVideoOptions) => void;
}

export function CopyLibraryPage({
  data,
  initialAccount,
  initialPlatform,
  loading,
  onRefresh,
  onOpenVideo,
}: CopyLibraryPageProps) {
  const rows = useMemo<CopyRow[]>(() => {
    const list: CopyRow[] = [];
    data.videos.forEach((video) => {
      video.publish.platforms.forEach((p) => {
        list.push({
          id: `${video.id}-${p.platform}`,
          kind: 'platform',
          account: video.account,
          accountName: video.accountName,
          episodeId: video.episodeId,
          videoTitle: video.title,
          videoCode: video.code,
          platform: p.platform,
          title: p.title,
          body: p.body,
          tags: p.tags,
          tagsText: p.tagsText,
          fullText: [p.title, p.body, p.tagsText].filter(Boolean).join('\n\n'),
          updatedAt: video.updatedAt,
          video,
        });
      });
      if (video.publish.firstComment) {
        list.push({
          id: `${video.id}-first-comment`,
          kind: 'firstComment',
          account: video.account,
          accountName: video.accountName,
          episodeId: video.episodeId,
          videoTitle: video.title,
          videoCode: video.code,
          platform: '首评',
          title: '',
          body: video.publish.firstComment,
          tags: [],
          tagsText: '',
          fullText: video.publish.firstComment,
          updatedAt: video.updatedAt,
          video,
        });
      }
    });
    return list;
  }, [data.videos]);

  const accountEnum = useMemo(() => {
    const map: Record<string, { text: string }> = {};
    data.accounts.forEach((a) => {
      map[a.slug] = { text: a.name };
    });
    return map;
  }, [data.accounts]);

  const platformEnum = useMemo(() => {
    const map: Record<string, { text: string }> = {};
    rows.forEach((r) => {
      map[r.platform] = {
        text: r.platform === '首评' ? '首评（评论区置顶）' : r.platform,
      };
    });
    return map;
  }, [rows]);

  const columns: ProColumns<CopyRow>[] = [
    {
      title: '关键词',
      dataIndex: 'keyword',
      hideInTable: true,
      fieldProps: { placeholder: '搜索标题 / 正文 / 标签 / 视频标题' },
    },
    {
      title: '账号 / 视频',
      dataIndex: 'account',
      width: 178,
      valueEnum: accountEnum,
      render: (_, record) => (
        <div>
          <Tag color="gold" style={{ marginInlineEnd: 0 }}>
            {record.accountName}
          </Tag>
          <div className="copy-video-title" style={{ marginTop: 4, fontSize: 12, fontWeight: 500 }}>
            {record.videoTitle}
          </div>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {record.episodeId} · {record.videoCode || '—'}
          </Text>
        </div>
      ),
    },
    {
      title: '平台',
      dataIndex: 'platform',
      width: 108,
      valueEnum: platformEnum,
      render: (_, record) => (
        <Tag color={platformColor(record.platform)} style={{ marginInlineEnd: 0 }}>
          {record.platform}
        </Tag>
      ),
    },
    {
      title: '标题',
      dataIndex: 'title',
      width: 196,
      hideInSearch: true,
      render: (_, record) =>
        record.kind === 'firstComment' ? (
          <Text type="secondary">置顶首评</Text>
        ) : (
          <Text strong ellipsis={{ tooltip: record.title }} style={{ maxWidth: 180 }}>
            {record.title}
          </Text>
        ),
    },
    {
      title: '正文预览',
      dataIndex: 'body',
      width: 304,
      hideInSearch: true,
      render: (_, record) => (
        <Paragraph
          ellipsis={{ rows: 3, tooltip: record.body }}
          style={{ marginBottom: 0, maxWidth: 284, fontSize: 12.5 }}
        >
          {record.body}
        </Paragraph>
      ),
    },
    {
      title: '标签',
      dataIndex: 'tagsText',
      width: 152,
      hideInSearch: true,
      render: (_, record) =>
        record.tags.length ? (
          <Space size={[4, 4]} wrap>
            {record.tags.map((t) => (
              <Tag key={t} color="gold" style={{ marginInlineEnd: 0 }}>
                {t}
              </Tag>
            ))}
          </Space>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: '操作',
      valueType: 'option',
      width: 300,
      fixed: 'right',
      render: (_, record) => (
        <Space size={4} wrap>
          {record.kind === 'firstComment' ? (
            <CopyButton
              text={record.body}
              label="复制首评"
              type="primary"
              successText="已复制首评"
            />
          ) : (
            <>
              <CopyButton text={record.title} label="复制标题" successText="已复制标题" />
              <CopyButton text={record.body} label="复制正文" successText="已复制正文" />
              <CopyButton text={record.tagsText} label="复制标签" successText="已复制标签" />
              <CopyButton
                text={record.fullText}
                label="复制全套"
                type="primary"
                successText="已复制标题 + 正文 + 标签"
              />
            </>
          )}
          <Button
            size="small"
            onClick={() =>
              onOpenVideo(record.video, {
                tab: 'copy',
                platform: record.kind === 'firstComment' ? '首评' : record.platform,
              })
            }
          >
            打开
          </Button>
        </Space>
      ),
    },
  ];

  const request = async (params: CopySearchParams) => {
    const keyword = String(params.keyword || '').trim().toLowerCase();
    const filtered = rows.filter((row) => {
      if (params.account && row.account !== params.account) return false;
      if (params.platform && row.platform !== params.platform) return false;
      if (keyword) {
        const hay = [
          row.title,
          row.body,
          row.tagsText,
          row.platform,
          row.videoTitle,
          row.videoCode,
          row.episodeId,
          row.accountName,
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
      title="发布文案"
      subTitle={`共 ${rows.length} 条可复制内容：平台文案 ${data.stats.platformCopies} 条 + 首评 ${data.stats.firstComments} 条；复制标题、正文、标签或整段首评`}
      extra={
        <Button icon={<ReloadOutlined />} onClick={onRefresh} loading={loading}>
          刷新数据
        </Button>
      }
    >
      <ProTable<CopyRow>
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
        scroll={{ x: 1240 }}
        headerTitle="文案列表"
      />
    </PageContainer>
  );
}
