# 风格模板（复制为 `styles/<style-id>.md` 后填写）

> 拆分风格时保持以下小节齐全；`{{...}}` 为待填槽位。风格文件只描述“怎么写、长什么样”，通用素材拆解流水线、合规与确认门沿用 `../breakdown-rewrite-playbook.md`。

## 风格元信息

| 项 | 值 |
| :--- | :--- |
| style id | `{{STYLE_ID}}`（小写 kebab-case） |
| 风格名 | {{STYLE_NAME}} |
| 适用题材 | {{SUITABLE_TOPICS}} |
| 口吻与视角 | {{PERSPECTIVE_AND_TONE}} |
| 验收样例 | `examples/{{SAMPLE_FILE}}`（可选） |

## 1. 适用与口吻

{{WHO_USES_IT_AND_VOICE}}

## 2. 结构公式

> **结构公式**：{{FORMULA_LINE}}

## 3. 输出骨架（标题与顺序逐字保留）

```markdown
# {{TITLE_PATTERN}}

> **结构公式**：{{FORMULA_LINE}}

## 1. {{BLOCK_1}}
## 2. {{BLOCK_2}}
## 3. {{BLOCK_3}}
### {{SUB_1}}
### {{SUB_2}}
### {{SUB_3}}
### {{SUB_4}}
## 4. {{BLOCK_4}}
## 附：{{APPENDIX}}
```

不得压扁层级、不得增删模块或调换顺序。

## 4. 每层节拍模板

### 4.1 {{BLOCK_1}}

- {{BEAT_1}}
- {{BEAT_2}}
- {{BEAT_3}}

### 4.2 {{BLOCK_2}}

- {{BEAT_1}}
- {{BEAT_2}}

### 4.3 {{BLOCK_3}}

每小节必含：

- {{REQUIRED_ELEMENT_1}}
- {{REQUIRED_ELEMENT_2}}
- {{REQUIRED_ELEMENT_3}}

特殊位置要求：

- {{SPECIAL_POSITION_RULE}}

### 4.4 {{BLOCK_4}}

- {{BEAT_1}}
- {{BEAT_2}}
- {{BEAT_3}}
- {{BEAT_4}}

### 4.5 附：{{APPENDIX}}

- {{APPENDIX_RULES}}

## 5. 文风与格式规则

- {{STYLE_RULE_1}}
- {{STYLE_RULE_2}}
- {{STYLE_RULE_3}}

## 6. 交付前 QA

- [ ] 输出骨架与标题逐字齐全、顺序正确
- [ ] 每层必含节拍齐全
- [ ] 原素材事实锚点全部保留、无杜撰数字
- [ ] 合规：BLOCK = 0；WARN 已改写或标注人工复核
- [ ] （按风格补充）
