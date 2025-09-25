# Stake - 去中心化质押系统

<div align="center">

![Solidity](https://img.shields.io/badge/Solidity-^0.8.28-363636?style=for-the-badge&logo=solidity)
![Hardhat](https://img.shields.io/badge/Hardhat-2.22.19-FFF100?style=for-the-badge&logo=hardhat)
![OpenZeppelin](https://img.shields.io/badge/OpenZeppelin-5.0.2-4E5EE4?style=for-the-badge&logo=openzeppelin)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

**基于区块链的多币种质押系统，支持ETH和ERC20代币质押，提供MetaNode代币奖励**

[功能特性](#-功能特性) •
[快速开始](#-快速开始) •
[部署指南](#-部署指南) •
[API文档](#-api文档) •
[测试](#-测试) •
[安全性](#-安全性)

</div>

---

## 📋 项目概述

Stake是一个功能完整的去中心化质押系统，允许用户质押ETH或ERC20代币来获得MetaNode（META）代币奖励。系统支持多个独立的质押池，每个池可以配置不同的质押代币、奖励权重、最小质押金额和解质押锁定期。

### 🎯 核心功能

- **多币种质押**: 支持ETH原生代币和任意ERC20代币质押
- **灵活的池管理**: 支持多个独立质押池，每个池可独立配置
- **奖励分发**: 基于质押时间和金额按权重分配MetaNode代币奖励
- **安全解质押**: 解质押需要等待锁定期，防止恶意攻击
- **可升级架构**: 使用OpenZeppelin代理模式，支持合约升级
- **权限管理**: 完善的权限控制和紧急暂停机制
- **全面测试**: 包含单元测试、集成测试和安全性测试

## ✨ 功能特性

### 🔐 质押功能
- ✅ **ETH质押**: 直接质押以太坊原生代币
- ✅ **ERC20质押**: 质押任意符合标准的ERC20代币  
- ✅ **最小金额限制**: 每个池可设置最小质押金额要求
- ✅ **实时奖励计算**: 基于区块时间实时计算用户奖励

### 🔓 解质押功能  
- ✅ **部分解质押**: 支持部分解质押，无需全部退出
- ✅ **锁定期保护**: 解质押后需等待锁定期才能提取
- ✅ **批量提取**: 支持一次性提取多个解质押请求
- ✅ **紧急提取**: 提供紧急提取功能（无奖励）

### 🎁 奖励系统
- ✅ **按权重分配**: 根据池权重和用户质押比例分配奖励
- ✅ **实时领取**: 用户可随时领取已累积的奖励
- ✅ **复合增长**: 支持奖励再投资，实现复合增长
- ✅ **精确计算**: 使用高精度算法确保奖励分配公平

### 🛠️ 管理功能
- ✅ **池管理**: 添加、更新、暂停/激活质押池
- ✅ **参数调整**: 动态调整池权重、最小质押额、锁定期
- ✅ **功能开关**: 独立控制质押、解质押、领奖功能
- ✅ **紧急控制**: 合约暂停和紧急资产提取

### 🔒 安全特性
- ✅ **重入保护**: 全面的重入攻击防护
- ✅ **权限控制**: 基于角色的访问控制
- ✅ **参数验证**: 严格的输入参数验证
- ✅ **溢出保护**: 使用SafeMath防止数值溢出

## 🚀 快速开始

### 📋 前提条件

确保您的开发环境安装了以下工具：

- **Node.js** (v16.0.0 或更高版本)
- **npm** 或 **yarn**
- **Git**

### 📦 安装依赖

```bash
# 克隆项目
git clone https://github.com/your-username/Stake.git
cd Stake

# 安装依赖
npm install
```

### ⚙️ 环境配置

创建 `.env` 文件并配置必要的环境变量：

```bash
# 部署者私钥 (不要提交真实私钥到git)
PRIVATE_KEY=your_private_key_here

# 网络RPC URLs
SEPOLIA_RPC_URL=https://rpc.sepolia.org
MAINNET_RPC_URL=https://eth-mainnet.alchemyapi.io/v2/your-api-key

# Etherscan API密钥 (用于合约验证)
ETHERSCAN_API_KEY=your_etherscan_api_key_here
```

### 🔨 编译合约

```bash
# 编译所有合约
npm run compile

# 清理编译缓存
npm run clean
```

### 🧪 运行测试

```bash
# 运行所有测试
npm test

# 只运行单元测试
npm run test:unit

# 运行测试覆盖率
npm run test:coverage
```

## 🚀 部署指南

### 🌐 本地部署

1. **启动本地节点**
```bash
npm run node
```

2. **部署到本地网络**
```bash
npm run deploy
```

### 🧪 Sepolia测试网部署

1. **确保有足够的测试ETH**
   - 从 [Sepolia Faucet](https://sepoliafaucet.com/) 获取测试ETH

2. **部署到Sepolia**
```bash
npm run deploy:sepolia
```

3. **验证合约**
```bash
npm run verify:sepolia
```

### 📋 部署后配置

部署完成后，您需要进行以下配置：

1. **转移奖励代币**
```javascript
// 给StakePool合约转移MetaNode代币作为奖励
await metaNodeToken.transfer(stakePoolAddress, ethers.parseEther("1000000"));
```

2. **创建质押池**
```javascript
// 创建ETH质押池
await stakePool.addPool(
    ethers.ZeroAddress,           // ETH池
    100,                          // 权重
    ethers.parseEther("0.001"),   // 最小质押0.001 ETH
    200,                          // 锁定200区块
    false
);

// 创建ERC20代币池
await stakePool.addPool(
    tokenAddress,                 // ERC20代币地址
    50,                           // 权重
    ethers.parseEther("100"),     // 最小质押100代币
    100,                          // 锁定100区块
    false
);
```

## 📖 API文档

### 🏗️ 合约架构

```
├── StakePool.sol          # 主质押合约
├── MetaNodeToken.sol      # 奖励代币合约
└── 依赖合约
    ├── @openzeppelin/contracts-upgradeable/
    ├── @openzeppelin/contracts/
    └── hardhat/console.sol
```

### 📊 数据结构

#### PoolInfo - 质押池信息
```solidity
struct PoolInfo {
    address stTokenAddress;      // 质押代币地址 (address(0) = ETH)
    uint256 poolWeight;         // 池权重
    uint256 lastRewardBlock;    // 最后奖励区块
    uint256 accMetaNodePerST;   // 累积每质押代币的奖励
    uint256 stTokenAmount;      // 池内总质押量
    uint256 minDepositAmount;   // 最小质押金额
    uint256 unstakeLockedBlocks;// 解质押锁定区块数
    bool isActive;              // 池是否激活
}
```

#### UserInfo - 用户信息
```solidity
struct UserInfo {
    uint256 stAmount;           // 用户质押数量
    uint256 finishedMetaNode;   // 已分配奖励
    uint256 pendingMetaNode;    // 待领取奖励
    UnstakeRequest[] requests;  // 解质押请求数组
}
```

#### UnstakeRequest - 解质押请求
```solidity
struct UnstakeRequest {
    uint256 amount;             // 解质押数量
    uint256 unlockBlock;        // 解锁区块号
}
```

### 🔧 主要函数

#### 用户函数

```solidity
// 质押函数
function stake(uint256 _pid, uint256 _amount) external payable

// 解质押函数  
function unstake(uint256 _pid, uint256 _amount) external

// 提取解质押的代币
function withdraw(uint256 _pid) external

// 领取奖励
function claim(uint256 _pid) external

// 紧急提取（无奖励）
function emergencyWithdraw(uint256 _pid) external
```

#### 管理员函数

```solidity
// 添加新的质押池
function addPool(
    address _stTokenAddress,
    uint256 _poolWeight, 
    uint256 _minDepositAmount,
    uint256 _unstakeLockedBlocks,
    bool _withUpdate
) external onlyOwner

// 更新池配置
function updatePool(
    uint256 _pid,
    uint256 _poolWeight,
    uint256 _minDepositAmount, 
    uint256 _unstakeLockedBlocks,
    bool _withUpdate
) external onlyOwner

// 设置功能开关
function setStakeEnabled(bool _enabled) external onlyOwner
function setUnstakeEnabled(bool _enabled) external onlyOwner  
function setClaimEnabled(bool _enabled) external onlyOwner

// 暂停/恢复合约
function pause() external onlyOwner
function unpause() external onlyOwner
```

#### 视图函数

```solidity
// 计算待领取奖励
function pendingMetaNode(uint256 _pid, address _user) external view returns (uint256)

// 获取可提取金额
function getWithdrawableAmount(uint256 _pid, address _user) external view returns (uint256)

// 获取用户解质押请求数量
function getUserRequestCount(uint256 _pid, address _user) external view returns (uint256)

// 获取池数量
function poolLength() external view returns (uint256)
```

## 🧪 测试

项目包含全面的测试套件，覆盖所有核心功能：

### 🔬 单元测试

- **MetaNodeToken测试**: 代币铸造、销毁、转账等功能
- **StakePool测试**: 质押、解质押、奖励、管理功能

```bash
# 运行单元测试
npm run test:unit

# 运行特定测试文件
npx hardhat test test/unit/StakePool.test.js
```

### 🧩 集成测试

- **完整工作流程测试**: 模拟真实用户操作流程
- **性能测试**: 多用户、高频操作测试
- **安全性测试**: 重入攻击、权限控制测试

```bash
# 运行集成测试
npx hardhat test test/integration/
```

### 📊 测试覆盖率

```bash
# 生成测试覆盖率报告
npm run test:coverage
```

### 🎯 测试场景

#### 基础功能测试
- ✅ 合约部署和初始化
- ✅ 质押池添加和管理
- ✅ ETH和ERC20代币质押
- ✅ 解质押和提取流程
- ✅ 奖励计算和领取

#### 边界条件测试
- ✅ 最小/最大金额测试
- ✅ 零余额操作测试
- ✅ 极端参数测试
- ✅ 长时间运行测试

#### 安全性测试
- ✅ 重入攻击防护
- ✅ 权限控制验证
- ✅ 合约暂停功能
- ✅ 紧急提取测试

#### 性能测试
- ✅ 多用户并发操作
- ✅ 大量解质押请求处理
- ✅ 池动态管理性能
- ✅ Gas优化验证

## 🔐 安全性

### 🛡️ 安全措施

1. **重入攻击防护**
   - 使用OpenZeppelin的ReentrancyGuard
   - 在所有外部调用前更新状态

2. **权限控制**
   - 基于Ownable的管理员权限
   - 多层权限验证机制

3. **参数验证**
   - 严格的输入参数检查
   - 边界条件验证

4. **溢出保护**
   - 使用Solidity 0.8.x内置溢出检查
   - 关键计算使用SafeMath模式

5. **暂停机制**
   - 紧急情况下可暂停合约
   - 分级暂停控制

### 🔍 已知风险和缓解措施

| 风险类型 | 描述 | 缓解措施 |
|---------|------|---------|
| 智能合约风险 | 代码漏洞可能导致资金损失 | 全面测试、代码审计、渐进式部署 |
| 管理员风险 | 管理员权限过大 | 多签钱包、时间锁、权限最小化 |
| 预言机风险 | 外部价格数据依赖 | 多源预言机、价格偏差保护 |
| 流动性风险 | 大量解质押可能影响系统 | 锁定期设计、奖励激励机制 |

### 🏥 紧急响应

1. **暂停功能**
   ```solidity
   // 紧急暂停所有用户操作
   function pause() external onlyOwner
   ```

2. **紧急提取**
   ```solidity
   // 管理员紧急提取资产
   function emergencyTokenWithdraw(address token, uint256 amount, address to) external onlyOwner
   ```

3. **用户紧急提取**
   ```solidity
   // 用户紧急提取质押资产（无奖励）
   function emergencyWithdraw(uint256 _pid) external
   ```

## 📈 使用示例

### 💰 质押ETH

```javascript
// 连接到合约
const stakePool = await ethers.getContractAt("StakePool", stakePoolAddress);

// 质押1 ETH到池0
const stakeAmount = ethers.parseEther("1.0");
await stakePool.stake(0, stakeAmount, { value: stakeAmount });

console.log("质押成功！");
```

### 🪙 质押ERC20代币

```javascript
// 首先授权StakePool使用您的代币
const tokenContract = await ethers.getContractAt("IERC20", tokenAddress);
const stakeAmount = ethers.parseEther("1000");

await tokenContract.approve(stakePoolAddress, stakeAmount);

// 然后质押代币
await stakePool.stake(1, stakeAmount);

console.log("ERC20代币质押成功！");
```

### 🎁 领取奖励

```javascript
// 查看待领取奖励
const pendingReward = await stakePool.pendingMetaNode(0, userAddress);
console.log(`待领取奖励: ${ethers.formatEther(pendingReward)} META`);

// 领取奖励
await stakePool.claim(0);
console.log("奖励领取成功！");
```

### 🔓 解质押和提取

```javascript
// 发起解质押请求
const unstakeAmount = ethers.parseEther("0.5");
await stakePool.unstake(0, unstakeAmount);

// 等待锁定期结束后提取
// ... 等待足够的区块 ...

// 提取解质押的代币
await stakePool.withdraw(0);
console.log("代币提取成功！");
```

## 🔧 配置参数

### ⚙️ 系统参数

- **META_NODE_PER_BLOCK**: 每个区块的奖励数量 (1 META)
- **MAX_POOL_COUNT**: 最大池数量限制 (100)
- **PRECISION**: 奖励计算精度 (1e12)

### 🎯 池配置参数

- **poolWeight**: 池权重，影响奖励分配比例
- **minDepositAmount**: 最小质押金额要求
- **unstakeLockedBlocks**: 解质押锁定区块数
- **stTokenAddress**: 质押代币地址 (address(0) = ETH)

### 🕰️ 时间参数

基于以太坊区块时间（~12秒）：
- **200 区块** ≈ 40分钟
- **7200 区块** ≈ 1天  
- **50400 区块** ≈ 1周
- **216000 区块** ≈ 1个月

## 🤝 贡献指南

我们欢迎社区贡献！请遵循以下步骤：

1. **Fork项目**
2. **创建功能分支** (`git checkout -b feature/amazing-feature`)
3. **提交更改** (`git commit -m 'Add some amazing feature'`)
4. **推送分支** (`git push origin feature/amazing-feature`) 
5. **创建Pull Request**

### 📝 代码规范

- 使用Solidity 0.8.28+
- 遵循OpenZeppelin编码标准
- 添加完整的NatSpec注释
- 确保100%测试覆盖率

### 🐛 报告问题

请使用GitHub Issues报告问题，包含：
- 详细的问题描述
- 复现步骤
- 期望行为
- 实际行为
- 环境信息

## 📜 许可证

本项目采用MIT许可证 - 详见 [LICENSE](LICENSE) 文件

## 🙏 致谢

- [OpenZeppelin](https://openzeppelin.com/) - 提供安全的智能合约库
- [Hardhat](https://hardhat.org/) - 以太坊开发环境
- [Ethers.js](https://docs.ethers.io/) - 以太坊JavaScript库

## 📞 联系我们

- **项目主页**: [GitHub仓库地址]
- **文档**: [文档链接]
- **社区**: [Discord/Telegram链接]
- **邮箱**: [联系邮箱]

---

<div align="center">

**⭐ 如果这个项目对您有帮助，请给我们一个星标！⭐**

Made with ❤️ by the Stake Team

</div>
