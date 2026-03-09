# OpsDash API - 缺失功能检查报告

## 📋 项目需求清单

根据项目描述，需要实现以下功能：
1. ✅ Role-based operational logging system（基于角色的运营日志系统）
2. ⚠️ Multi-level reporting workflow (operators → supervisors → managers)（多级报告工作流）
3. ✅ Shift handover and reporting system（班次交接和报告系统）
4. ❌ Operational dashboard / situational awareness view（运营仪表板/态势感知视图）
5. ❌ Audit trail and activity tracking（审计跟踪和活动跟踪）
6. ❌ PDF report generation（PDF报告生成）
7. ❌ Email distribution of reports（报告邮件分发）
8. ⚠️ Role-based permissions（基于角色的权限）
9. ❌ Authentication & Authorization（认证和授权）

---

## ✅ 已实现的功能

### 1. 基础数据模型
- ✅ User（用户）- 包含角色字段（admin, manager, operator, viewer）
- ✅ Shift（班次）
- ✅ Task（任务）
- ✅ Log（日志）- 支持不同级别（info, warning, error, critical）
- ✅ HandoverLog（交接日志）
- ✅ Incident（事件）
- ✅ Report（报告）- 基础结构

### 2. RESTful API 路由
- ✅ `/api/users` - 用户CRUD
- ✅ `/api/shifts` - 班次CRUD
- ✅ `/api/tasks` - 任务CRUD
- ✅ `/api/logs` - 日志CRUD
- ✅ `/api/handover-logs` - 交接日志CRUD
- ✅ `/api/incidents` - 事件CRUD
- ✅ `/api/reports` - 报告CRUD

### 3. 统一响应格式
- ✅ 成功响应
- ✅ 分页响应
- ✅ 错误响应

---

## ❌ 缺失的关键功能

### 1. **认证和授权系统** 🔴 高优先级

**问题：**
- ❌ 没有用户认证（登录/注册）
- ❌ 没有JWT或Session管理
- ❌ User模型缺少密码字段
- ❌ 没有认证中间件
- ❌ 所有API端点都是公开的，没有任何保护

**需要实现：**
- [ ] 用户密码字段（加密存储）
- [ ] 登录/注册端点
- [ ] JWT token生成和验证
- [ ] 认证中间件（`authMiddleware`）
- [ ] 密码重置功能
- [ ] Token刷新机制

**建议依赖：**
```json
{
  "jsonwebtoken": "^9.0.0",
  "bcryptjs": "^2.4.3",
  "@types/jsonwebtoken": "^9.0.0",
  "@types/bcryptjs": "^2.4.3"
}
```

---

### 2. **基于角色的权限控制** 🔴 高优先级

**问题：**
- ⚠️ 有角色定义，但没有权限检查中间件
- ❌ 路由没有基于角色的访问控制
- ❌ 没有权限管理工具

**需要实现：**
- [ ] 权限中间件（`requireRole`）
- [ ] 权限定义（每个角色可以执行的操作）
- [ ] 路由级别的权限保护
- [ ] 资源级别的权限检查（如：用户只能编辑自己的数据）

**权限矩阵建议：**
```
- admin: 所有权限
- manager: 查看所有数据，审批报告，管理operators
- operator: 创建日志、任务、报告，查看自己的数据
- viewer: 只读权限
```

---

### 3. **PDF报告生成** 🔴 高优先级

**问题：**
- ❌ 没有PDF生成功能
- ❌ Report模型没有PDF文件路径或存储字段
- ❌ 没有PDF模板

**需要实现：**
- [ ] PDF生成服务（使用puppeteer或pdfkit）
- [ ] 报告模板（HTML/CSS）
- [ ] PDF存储（本地或云存储）
- [ ] 报告下载端点（`GET /api/reports/:id/pdf`）
- [ ] 报告生成队列（对于大型报告）

**建议依赖：**
```json
{
  "puppeteer": "^21.0.0",
  "handlebars": "^4.7.8"
}
```

---

### 4. **邮件分发系统** 🔴 高优先级

**问题：**
- ❌ 没有邮件发送功能
- ❌ Report模型没有收件人列表
- ❌ 没有邮件模板

**需要实现：**
- [ ] 邮件服务配置（SMTP）
- [ ] 邮件发送服务
- [ ] 报告邮件模板
- [ ] 邮件发送端点（`POST /api/reports/:id/send-email`）
- [ ] 邮件发送历史记录
- [ ] 邮件队列（异步发送）

**建议依赖：**
```json
{
  "nodemailer": "^6.9.0",
  "@types/nodemailer": "^6.4.0"
}
```

---

### 5. **多级报告工作流** 🟡 中优先级

**问题：**
- ⚠️ Report模型缺少工作流状态
- ❌ 没有审批流程
- ❌ 没有工作流状态转换逻辑

**需要实现：**
- [ ] Report模型添加状态字段（draft, submitted, under_review, approved, rejected）
- [ ] 报告提交端点（operator → supervisor）
- [ ] 报告审批端点（supervisor → manager）
- [ ] 工作流状态转换记录
- [ ] 审批历史记录

**工作流状态：**
```
draft → submitted → under_review → approved/rejected
```

---

### 6. **审计跟踪和活动记录** 🟡 中优先级

**问题：**
- ❌ 没有专门的审计日志模型
- ❌ 没有记录用户操作历史
- ❌ 没有数据变更追踪

**需要实现：**
- [ ] AuditLog模型（记录所有重要操作）
- [ ] 审计中间件（自动记录API调用）
- [ ] 数据变更追踪（谁在什么时候修改了什么）
- [ ] 审计日志查询端点
- [ ] 敏感操作记录（删除、权限变更等）

**AuditLog模型建议字段：**
```typescript
{
  action: string;        // create, update, delete, login, etc.
  resource: string;      // User, Report, etc.
  resourceId: ObjectId;
  userId: ObjectId;
  changes?: object;      // 变更前后对比
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
}
```

---

### 7. **运营仪表板API** 🟡 中优先级

**问题：**
- ❌ 没有dashboard聚合数据端点
- ❌ 没有实时统计信息
- ❌ 没有态势感知视图数据

**需要实现：**
- [ ] Dashboard统计端点（`GET /api/dashboard/stats`）
- [ ] 实时指标（活跃班次、待处理任务、未解决事件等）
- [ ] 趋势数据（按时间段的统计）
- [ ] 关键指标（KPI）
- [ ] 告警和通知汇总

**Dashboard数据建议：**
```typescript
{
  activeShifts: number;
  pendingTasks: number;
  openIncidents: number;
  reportsPendingApproval: number;
  recentActivities: Activity[];
  shiftStatus: ShiftStatus[];
  incidentSeverity: SeverityCount[];
}
```

---

### 8. **其他缺失功能** 🟢 低优先级

#### 8.1 文件上传
- ❌ 没有文件上传功能
- ❌ 日志/报告无法附加文件
- 需要：multer中间件，文件存储

#### 8.2 数据验证
- ⚠️ 缺少输入验证中间件
- 需要：express-validator或zod

#### 8.3 环境配置
- ⚠️ 没有.env.example文件
- ⚠️ 配置管理不完善

#### 8.4 日志记录
- ⚠️ 只有morgan，缺少结构化日志
- 需要：winston或pino

#### 8.5 API文档
- ❌ 没有API文档（Swagger/OpenAPI）
- 需要：swagger-ui-express

#### 8.6 测试
- ❌ 没有单元测试
- ❌ 没有集成测试
- 需要：jest, supertest

#### 8.7 数据库索引
- ⚠️ 模型缺少性能优化索引
- 需要：为常用查询字段添加索引

---

## 📊 优先级总结

### 🔴 高优先级（必须实现）
1. **认证和授权系统** - 安全基础
2. **基于角色的权限控制** - 核心功能
3. **PDF报告生成** - 核心需求
4. **邮件分发系统** - 核心需求

### 🟡 中优先级（重要功能）
5. **多级报告工作流** - 业务逻辑
6. **审计跟踪** - 合规性
7. **运营仪表板API** - 用户体验

### 🟢 低优先级（增强功能）
8. 文件上传、数据验证、日志记录、API文档、测试等

---

## 🛠️ 建议的实施顺序

1. **第一阶段：安全基础**
   - 实现认证系统（JWT）
   - 实现权限中间件
   - 保护所有API端点

2. **第二阶段：核心功能**
   - 实现PDF生成
   - 实现邮件分发
   - 完善报告工作流

3. **第三阶段：增强功能**
   - 实现审计跟踪
   - 实现Dashboard API
   - 添加文件上传

4. **第四阶段：完善和优化**
   - 添加测试
   - 完善文档
   - 性能优化

---

## 📝 注意事项

1. **User模型需要添加：**
   - `password` 字段（加密）
   - `lastLogin` 字段
   - `refreshToken` 字段（可选）

2. **Report模型需要添加：**
   - `status` 字段（工作流状态）
   - `approvedBy` 字段
   - `approvedAt` 字段
   - `pdfPath` 字段
   - `emailRecipients` 字段
   - `emailSentAt` 字段

3. **需要创建新模型：**
   - `AuditLog` - 审计日志
   - `EmailLog` - 邮件发送记录（可选）

4. **需要创建新路由：**
   - `/api/auth` - 认证相关
   - `/api/dashboard` - 仪表板数据

5. **需要创建中间件：**
   - `auth.ts` - 认证中间件
   - `permissions.ts` - 权限中间件
   - `audit.ts` - 审计中间件

---

## ✅ 检查完成

检查日期：2024年
检查范围：OpsDash-API 后端代码库
检查结果：发现8个主要缺失功能，其中4个为高优先级
