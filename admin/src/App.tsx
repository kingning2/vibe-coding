import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Tooltip, Typography } from 'antd';
import {
  CopyOutlined,
  DashboardOutlined,
  ReloadOutlined,
  SyncOutlined,
  TeamOutlined,
  VideoCameraOutlined,
} from '@ant-design/icons';
import { ProLayout } from '@ant-design/pro-components';
import type { DashboardData, Episode, OpenVideoOptions, RoutePath, RouteState, DetailTab } from './types';
import { fetchDashboard } from './api';
import { formatDateTime } from './utils';
import { OverviewPage } from './pages/OverviewPage';
import { AccountsPage } from './pages/AccountsPage';
import { VideosPage } from './pages/VideosPage';
import { CopyLibraryPage } from './pages/CopyLibraryPage';
import { VideoDetailDrawer } from './components/VideoDetailDrawer';

const { Text } = Typography;

const ROUTE_PATHS: RoutePath[] = ['/overview', '/accounts', '/videos', '/copy'];

function readHash(): RouteState {
  const raw = window.location.hash.replace(/^#/, '') || '/overview';
  const [pathPart, queryPart = ''] = raw.split('?');
  const candidate = (pathPart.startsWith('/') ? pathPart : `/${pathPart}`) as RoutePath;
  const path = ROUTE_PATHS.includes(candidate) ? candidate : '/overview';
  const query: Record<string, string> = {};
  new URLSearchParams(queryPart).forEach((value, key) => {
    if (value) query[key] = value;
  });
  return { path, query };
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => readHash());
  const [data, setData] = useState<DashboardData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<{
    videoId: string;
    tab: DetailTab;
    platform?: string;
  } | null>(null);

  useEffect(() => {
    const onHashChange = () => setRoute(readHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const next = await fetchDashboard();
      setData(next);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const navigate = useCallback((to: string) => {
    const normalized = to.startsWith('/') ? to : `/${to}`;
    const nextHash = `#${normalized}`;
    if (window.location.hash === nextHash) {
      setRoute(readHash());
    } else {
      window.location.hash = nextHash;
    }
  }, []);

  const openVideo = useCallback((video: Episode, opts?: OpenVideoOptions) => {
    setDetail({
      videoId: video.id,
      tab: opts?.tab || 'preview',
      platform: opts?.platform,
    });
  }, []);

  const detailVideo = useMemo(() => {
    if (!detail || !data) return null;
    return data.videos.find((v) => v.id === detail.videoId) || null;
  }, [data, detail]);

  const menuRoute = useMemo(
    () => ({
      path: '/',
      routes: [
        { path: '/overview', name: '概览', icon: <DashboardOutlined /> },
        { path: '/accounts', name: '账号管理', icon: <TeamOutlined /> },
        { path: '/videos', name: '全部视频', icon: <VideoCameraOutlined /> },
        { path: '/copy', name: '发布文案', icon: <CopyOutlined /> },
      ],
    }),
    [],
  );

  const accountQuery = route.query.account;
  const platformQuery = route.query.platform;

  let content: React.ReactNode;
  if (!data && busy) {
    content = (
      <div className="center-state">
        <SyncOutlined spin className="center-state-icon" />
        <div className="center-state-title">正在扫描账号与视频…</div>
        <Text type="secondary">读取 accounts/* 下的脚本、发布文案与成片信息</Text>
      </div>
    );
  } else if (!data && error) {
    content = (
      <div className="center-state">
        <Alert
          type="error"
          showIcon
          message="数据加载失败"
          description={error}
          style={{ maxWidth: 520, width: '100%' }}
        />
        <Button type="primary" icon={<ReloadOutlined />} onClick={() => void load()} loading={busy}>
          重新加载
        </Button>
      </div>
    );
  } else if (data) {
    switch (route.path) {
      case '/accounts':
        content = (
          <AccountsPage data={data} loading={busy} onRefresh={() => void load()} onNavigate={navigate} />
        );
        break;
      case '/videos':
        content = (
          <VideosPage
            data={data}
            initialAccount={accountQuery}
            initialPlatform={platformQuery}
            loading={busy}
            onRefresh={() => void load()}
            onOpenVideo={openVideo}
          />
        );
        break;
      case '/copy':
        content = (
          <CopyLibraryPage
            data={data}
            initialAccount={accountQuery}
            initialPlatform={platformQuery}
            loading={busy}
            onRefresh={() => void load()}
            onOpenVideo={openVideo}
          />
        );
        break;
      default:
        content = (
          <OverviewPage
            data={data}
            loading={busy}
            onRefresh={() => void load()}
            onNavigate={navigate}
            onOpenVideo={openVideo}
          />
        );
    }
  } else {
    content = null;
  }

  return (
    <>
      <ProLayout
        title="矩阵视频管理台"
        logo={<div className="brand-logo">M</div>}
        layout="side"
        navTheme="light"
        fixedHeader
        fixSiderbar
        siderWidth={212}
        location={{ pathname: route.path }}
        route={menuRoute}
        menuItemRender={(item, dom) => (
          <a
            href={`#${item.path || '/overview'}`}
            onClick={(e) => {
              e.preventDefault();
              if (item.path) navigate(item.path);
            }}
          >
            {dom}
          </a>
        )}
        actionsRender={() => [
          <Tooltip
            key="updated"
            title={`数据扫描时间：${data ? formatDateTime(data.generatedAt) : '—'}`}
          >
            <span className="updated-at">
              <SyncOutlined /> {data ? formatDateTime(data.generatedAt) : '加载中'}
            </span>
          </Tooltip>,
          <Button
            key="refresh"
            type="text"
            icon={<ReloadOutlined spin={busy} />}
            onClick={() => void load()}
            loading={busy}
          >
            刷新
          </Button>,
        ]}
        token={{
          sider: {
            colorMenuBackground: '#0B0F14',
            colorTextMenu: 'rgba(255,255,255,0.72)',
            colorTextMenuSelected: '#F5A524',
            colorTextMenuActive: '#F5A524',
            colorBgMenuItemSelected: 'rgba(245,165,36,0.14)',
            colorBgMenuItemHover: 'rgba(255,255,255,0.06)',
            colorTextMenuTitle: '#FFFFFF',
          },
          header: {
            colorBgHeader: '#FFFFFF',
            colorHeaderTitle: '#0B0F14',
          },
          pageContainer: {
            paddingBlockPageContainerContent: 20,
            paddingInlinePageContainerContent: 24,
          },
        }}
      >
        <div className="app-content">
          {data && error ? (
            <Alert
              type="warning"
              showIcon
              message={`刷新失败：${error}（当前展示的是上一次扫描的数据）`}
              style={{ marginBottom: 16 }}
            />
          ) : null}
          {content}
        </div>
      </ProLayout>

      <VideoDetailDrawer
        video={detailVideo}
        open={Boolean(detail && detailVideo)}
        onClose={() => setDetail(null)}
        initialTab={detail?.tab}
        initialPlatform={detail?.platform}
      />
    </>
  );
}
