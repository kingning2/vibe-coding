import { useState, type MouseEvent } from 'react';
import { App, Button, Tooltip } from 'antd';
import type { ButtonProps } from 'antd';
import { CheckOutlined, CopyOutlined } from '@ant-design/icons';
import { copyText } from '../utils';

interface CopyButtonProps extends Omit<ButtonProps, 'onClick' | 'icon'> {
  text?: string;
  label?: string;
  successText?: string;
  emptyTip?: string;
  showIcon?: boolean;
  stopPropagation?: boolean;
}

export function CopyButton({
  text,
  label = '复制',
  successText,
  emptyTip = '暂无可复制内容',
  showIcon = true,
  stopPropagation = true,
  disabled,
  size = 'small',
  ...rest
}: CopyButtonProps) {
  const { message } = App.useApp();
  const [copied, setCopied] = useState(false);

  const handleClick = async (e: MouseEvent<HTMLElement>) => {
    if (stopPropagation) e.stopPropagation();
    if (!text) {
      message.warning(emptyTip);
      return;
    }
    const ok = await copyText(text);
    if (ok) {
      message.success(successText || `已复制${label}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } else {
      message.error('复制失败，请手动选择文本复制');
    }
  };

  const isDisabled = Boolean(disabled || !text);
  const button = (
    <Button
      {...rest}
      size={size}
      disabled={isDisabled}
      icon={showIcon ? copied ? <CheckOutlined /> : <CopyOutlined /> : undefined}
      onClick={handleClick}
    >
      {copied ? '已复制' : label}
    </Button>
  );

  if (isDisabled) {
    return (
      <Tooltip title={emptyTip}>
        <span>{button}</span>
      </Tooltip>
    );
  }
  return button;
}
