import { Button, Space, Tag, Tooltip, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { PageContainer, ProTable } from '@ant-design/pro-components';
import type { ProColumns } from '@ant-design/pro-components';
import type { Account, DashboardData } from '../types';
import { formatDuration } from '../utils';

const { Text } = Typography;

interface AccountsPageProps {
  data: DashboardData;
  loading: boolean;
  onRefresh: () => void;
  onNavigate: (to: string) => void;
}

export function AccountsPage({ data, loading, onRefresh, onNavigate }: AccountsPageProps) {
  const columns: ProColumns<Account>[] = [
    {
      title: '账号',
      dataIndex: 'name',
      width: 190,
      render: (_, record) => (
        <Space size={12} align="center">
          {record.fixedAssets.character.previewUrl ? (
            <img
              className="account-avatar account-avatar-img account-avatar-sm"
              src={record.fixedAssets.character.previewUrl}
              alt={record.name}
            />
          ) : (
            <div
              className="account-avatar account-avatar-text account-avatar-sm"
              style={{ background: record.palette.accent || '#F5A524' }}
            >
              {record.typeName.slice(0, 1)}
            </div>
          )}
          <div>
            <div className="account-name">{record.name}</div>
            <Text type="secondary" className="account-slug">
              {record.slug}
            </Text>
          </div>
        </Space>
      ),
    },
    {
      title: '类型 / 定位',
      dataIndex: 'typeName',
      width: 240,
      render: (_, record) => (
        <div>
          <Tag color="gold" style={{ marginInlineEnd: 0 }}>
            {record.typeName}
          </Tag>
          <div className="account-tagline account-tagline-sm">{record.tagline || '—'}</div>
        </div>
      ),
    },
    {
      title: '平台',
      dataIndex: 'platforms',
      width: 165,
      render: (_, record) => (
        <Space size={[4, 4]} wrap>
          {record.platforms.map((p) => (
            <Tag key={p} style={{ marginInlineEnd: 0 }}>
              {p}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: '固定资产',
      dataIndex: 'fixedAssets',
      width: 230,
      render: (_, record) => {
        const char = record.fixedAssets.character;
        const tts = record.fixedAssets.tts;
        return (
          <div className="asset-lines">
            <div className="asset-line">
              <Text type="secondary">人物小人</Text>
              <Tag color={char.status === 'set' ? 'success' : 'default'} style={{ marginInlineEnd: 0 }}>
                {char.status === 'set' ? '已设定' : '未设定'}
              </Tag>
              <Tooltip title={char.name || '—'}>
                <Text className="asset-line-text">{char.name || char.id || '—'}</Text>
              </Tooltip>
            </div>
            <div className="asset-line">
              <Text type="secondary">配音音色</Text>
              <Tag color={tts.status === 'set' ? 'success' : 'default'} style={{ marginInlineEnd: 0 }}>
                {tts.status === 'set' ? '已设定' : '未设定'}
              </Tag>
              <Tooltip title={tts.name || tts.voiceId || '—'}>
                <Text className="asset-line-text">{tts.name || tts.voiceId || '—'}</Text>
              </Tooltip>
            </div>
          </div>
        );
      },
    },
    {
      title: '内容产出',
      dataIndex: 'counts',
      width: 155,
      render: (_, record) => (
        <div className="asset-lines">
          <span>
            <b>{record.counts.episodes}</b> 期 <Text type="secondary">· 已出片 {record.counts.rendered}</Text>
          </span>
          <span>
            <b>{record.counts.copyItems}</b> 条文案 <Text type="secondary">· {formatDuration(record.counts.durationSec)}</Text>
          </span>
        </div>
      ),
    },
    {
      title: '操作',
      valueType: 'option',
      width: 170,
      fixed: 'right',
      render: (_, record) => (
        <Space size={6} wrap>
          <Button size="small" type="primary" onClick={() => onNavigate(`/videos?account=${record.slug}`)}>
            查看视频
          </Button>
          <Button size="small" onClick={() => onNavigate(`/copy?account=${record.slug}`)}>
            发布文案
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer
      title="账号管理"
      subTitle={`共 ${data.accounts.length} 个账号 · 固定资产与发布平台来自各账号 theme.json / AGENTS.md`}
      extra={
        <Button icon={<ReloadOutlined />} onClick={onRefresh} loading={loading}>
          刷新数据
        </Button>
      }
    >
      <ProTable<Account>
        rowKey="slug"
        columns={columns}
        dataSource={data.accounts}
        search={false}
        pagination={false}
        options={{ reload: false, density: true, fullScreen: false, setting: false }}
        scroll={{ x: 1150 }}
        cardProps={{ bodyStyle: { padding: 0 } }}
      />
    </PageContainer>
  );
}
