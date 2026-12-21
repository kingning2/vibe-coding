import ReactDOM from 'react-dom/client';
import { App as AntApp, ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import 'antd/dist/reset.css';
import App from './App';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: '#D48806',
          borderRadius: 8,
          colorBgLayout: '#F2F4F7',
          colorText: '#0F172A',
          fontFamily:
            "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif",
        },
        components: {
          Table: { headerBg: '#FAFAFA', headerColor: '#334155' },
        },
      }}
    >
      <AntApp>
        <App />
      </AntApp>
    </ConfigProvider>,
);
