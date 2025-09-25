/**
 * @title MetaNode代币部署脚本
 * @dev 使用hardhat-deploy插件部署MetaNode ERC20代币合约
 * @notice 这个脚本会部署MetaNode代币合约，作为质押系统的奖励代币
 */

// 导入必要的模块
const { network } = require("hardhat");
const { developmentChains } = require("../helper-hardhat-config");
const { verify } = require("../utils/verify");

// 部署函数，hardhat-deploy会自动调用这个函数
module.exports = async ({ getNamedAccounts, deployments }) => {
    // 从hardhat-deploy获取部署函数和日志函数
    const { deploy, log } = deployments;
    
    // 获取已命名的账户，deployer是部署者账户
    const { deployer } = await getNamedAccounts();
    
    // 打印开始部署的日志
    log("----------------------------------------------------");
    log("开始部署 MetaNode Token 合约...");
    log("部署者地址:", deployer);
    log("网络:", network.name);
    
    // 构造函数参数
    const args = [
        deployer  // _initialOwner: 将部署者设为初始拥有者
    ];
    
    // 部署合约
    const metaNodeToken = await deploy("MetaNodeToken", {
        from: deployer,           // 部署者地址
        args: args,              // 构造函数参数
        log: true,               // 显示部署日志
        waitConfirmations: network.config.blockConfirmations || 1,  // 等待确认的区块数
    });
    
    // 打印部署成功的信息
    log("✅ MetaNode Token 合约部署成功!");
    log("合约地址:", metaNodeToken.address);
    log("部署交易哈希:", metaNodeToken.transactionHash);
    log("Gas Used:", metaNodeToken.receipt.gasUsed.toString());
    
    // 如果不在开发链上且有Etherscan API密钥，则验证合约
    if (!developmentChains.includes(network.name) && process.env.ETHERSCAN_API_KEY) {
        log("等待区块确认后验证合约...");
        await verify(metaNodeToken.address, args);
    }
    
    // 打印分隔线
    log("----------------------------------------------------");
};

// 设置部署标签，可以用于选择性部署
module.exports.tags = ["all", "metanode", "token"];

// 设置部署依赖，这个合约没有依赖所以为空
module.exports.dependencies = []; 