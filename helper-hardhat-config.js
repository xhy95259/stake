/**
 * @title Hardhat配置辅助文件
 * @dev 包含不同网络的配置参数和常量定义
 * @notice 这个文件定义了各种网络配置，用于部署和测试
 */

// 网络配置映射
const networkConfig = {
    // 本地hardhat网络配置
    31337: {
        name: "hardhat",
        blockConfirmations: 1,           // 区块确认数
        gasPrice: "20000000000",         // 20 gwei
    },
    
    // Sepolia测试网配置
    11155111: {
        name: "sepolia",
        blockConfirmations: 6,           // 区块确认数
        gasPrice: "20000000000",         // 20 gwei
        ethUsdPriceFeed: "0x694AA1769357215DE4FAC081bf1f309aDC325306",  // Chainlink ETH/USD价格预言机
    },
    
    // Goerli测试网配置 (已弃用，仅作参考)
    5: {
        name: "goerli",
        blockConfirmations: 6,           // 区块确认数
        gasPrice: "20000000000",         // 20 gwei
        ethUsdPriceFeed: "0xD4a33860578De61DBAbDc8BFdb98FD742fA7028e",  // Chainlink ETH/USD价格预言机
    },
    
    // 以太坊主网配置
    1: {
        name: "mainnet",
        blockConfirmations: 6,           // 区块确认数
        gasPrice: "20000000000",         // 20 gwei
        ethUsdPriceFeed: "0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419",  // Chainlink ETH/USD价格预言机
    },
    
    // Polygon主网配置
    137: {
        name: "polygon",
        blockConfirmations: 6,           // 区块确认数
        gasPrice: "30000000000",         // 30 gwei
        maticUsdPriceFeed: "0xAB594600376Ec9fD91F8e885dADF0CE036862dE0", // Chainlink MATIC/USD价格预言机
    },
    
    // Polygon Mumbai测试网配置 (已弃用，仅作参考)
    80001: {
        name: "polygonMumbai",
        blockConfirmations: 6,           // 区块确认数
        gasPrice: "20000000000",         // 20 gwei
        maticUsdPriceFeed: "0xd0D5e3DB44DE05E9F294BB0a3bEEaF030DE24Ada", // Chainlink MATIC/USD价格预言机
    }
};

// 开发环境链名称列表
const developmentChains = ["hardhat", "localhost"];

// 常用的时间常量（以秒为单位）
const timeConstants = {
    SECOND: 1,
    MINUTE: 60,
    HOUR: 60 * 60,
    DAY: 24 * 60 * 60,
    WEEK: 7 * 24 * 60 * 60,
    MONTH: 30 * 24 * 60 * 60,
    YEAR: 365 * 24 * 60 * 60
};

// 常用的区块时间常量（大概的区块数）
const blockConstants = {
    // 以太坊大约12秒一个区块
    ETHEREUM: {
        BLOCK_TIME: 12,                      // 秒
        BLOCKS_PER_MINUTE: 5,               // 每分钟区块数
        BLOCKS_PER_HOUR: 300,               // 每小时区块数
        BLOCKS_PER_DAY: 7200,               // 每天区块数
        BLOCKS_PER_WEEK: 50400,             // 每周区块数
        BLOCKS_PER_MONTH: 216000,           // 每月区块数 (30天)
        BLOCKS_PER_YEAR: 2628000            // 每年区块数 (365天)
    },
    
    // Polygon大约2秒一个区块
    POLYGON: {
        BLOCK_TIME: 2,                       // 秒
        BLOCKS_PER_MINUTE: 30,              // 每分钟区块数
        BLOCKS_PER_HOUR: 1800,              // 每小时区块数
        BLOCKS_PER_DAY: 43200,              // 每天区块数
        BLOCKS_PER_WEEK: 302400,            // 每周区块数
        BLOCKS_PER_MONTH: 1296000,          // 每月区块数 (30天)
        BLOCKS_PER_YEAR: 15768000           // 每年区块数 (365天)
    }
};

// 质押池默认配置
const stakePoolDefaults = {
    // ETH质押池配置
    ETH_POOL: {
        poolWeight: 100,                     // 池权重
        minDepositAmount: "0.001",          // 最小质押金额 (ETH)
        unstakeLockedBlocks: 200,           // 解质押锁定区块数 (大约40分钟)
    },
    
    // ERC20代币池默认配置
    ERC20_POOL: {
        poolWeight: 50,                      // 池权重
        minDepositAmount: "100",            // 最小质押金额 (代币单位)
        unstakeLockedBlocks: 100,           // 解质押锁定区块数 (大约20分钟)
    },
    
    // MetaNode奖励配置
    REWARD_CONFIG: {
        metaNodePerBlock: "1",              // 每个区块的MetaNode奖励数量
        initialRewardSupply: "1000000",     // 初始奖励供应量
        maxSupply: "1000000000"             // 最大供应量
    }
};

// Gas限制配置
const gasLimits = {
    // 部署gas限制
    DEPLOY_GAS_LIMIT: 8000000,
    
    // 常用操作的gas限制
    OPERATIONS: {
        STAKE: 300000,                      // 质押操作
        UNSTAKE: 200000,                    // 解质押操作
        CLAIM: 150000,                      // 领取奖励操作
        WITHDRAW: 200000,                   // 提取操作
        ADD_POOL: 400000,                   // 添加池操作
        UPDATE_POOL: 150000                 // 更新池操作
    }
};

// 验证配置
const verificationConfig = {
    // 需要验证的网络
    VERIFY_NETWORKS: ["sepolia", "goerli", "mainnet", "polygon"],
    
    // 验证延迟时间（毫秒）
    VERIFICATION_DELAY: 30000,  // 30秒
    
    // 最大重试次数
    MAX_RETRIES: 3
};

// 导出所有配置
module.exports = {
    networkConfig,
    developmentChains,
    timeConstants,
    blockConstants,
    stakePoolDefaults,
    gasLimits,
    verificationConfig
}; 