/**
 * @title StakePool质押合约部署脚本
 * @dev 使用hardhat-deploy插件和@openzeppelin/hardhat-upgrades部署可升级的StakePool合约
 * @notice 这个脚本会部署StakePool质押合约，支持多种代币质押和MetaNode奖励分发
 */

// 导入必要的模块
const { network, ethers } = require("hardhat");
const { developmentChains } = require("../helper-hardhat-config");
const { verify } = require("../utils/verify");

// 部署函数，hardhat-deploy会自动调用这个函数
module.exports = async ({ getNamedAccounts, deployments }) => {
    // 从hardhat-deploy获取部署函数和日志函数
    const { deploy, log, get } = deployments;
    
    // 获取已命名的账户，deployer是部署者账户
    const { deployer } = await getNamedAccounts();
    
    // 打印开始部署的日志
    log("----------------------------------------------------");
    log("开始部署 StakePool 合约...");
    log("部署者地址:", deployer);
    log("网络:", network.name);
    
    // 获取之前部署的MetaNode代币合约地址
    const metaNodeToken = await get("MetaNodeToken");
    log("MetaNode Token 地址:", metaNodeToken.address);
    
    // 构造函数参数（注意：可升级合约的构造函数参数在initialize函数中）
    const initializeArgs = [
        metaNodeToken.address,  // _metaNodeToken: MetaNode代币合约地址
        deployer               // _owner: 合约拥有者地址
    ];
    
    // 部署可升级合约
    const stakePool = await deploy("StakePool", {
        from: deployer,                    // 部署者地址
        args: [],                         // 构造函数参数（可升级合约为空）
        log: true,                        // 显示部署日志
        proxy: {                          // 代理配置
            proxyContract: "OpenZeppelinTransparentProxy",  // 使用OpenZeppelin透明代理
            execute: {                    // 初始化调用
                init: {
                    methodName: "initialize",    // 初始化方法名
                    args: initializeArgs        // 初始化参数
                }
            }
        },
        waitConfirmations: network.config.blockConfirmations || 1,  // 等待确认的区块数
    });
    
    // 打印部署成功的信息
    log("✅ StakePool 合约部署成功!");
    log("代理合约地址:", stakePool.address);
    log("实现合约地址:", stakePool.implementation);
    log("部署交易哈希:", stakePool.transactionHash);
    log("Gas Used:", stakePool.receipt.gasUsed.toString());
    
    // 获取合约实例用于后续操作
    const stakePoolContract = await ethers.getContractAt("StakePool", stakePool.address);
    
    // 检查合约是否正确初始化
    const metaNodeTokenAddress = await stakePoolContract.metaNodeToken();
    const owner = await stakePoolContract.owner();
    
    log("验证合约初始化:");
    log("- MetaNode Token 地址:", metaNodeTokenAddress);
    log("- 合约拥有者:", owner);
    log("- 初始化验证:", metaNodeTokenAddress === metaNodeToken.address && owner === deployer ? "✅ 成功" : "❌ 失败");
    
    // 创建默认的ETH质押池
    log("\n创建默认的ETH质押池...");
    try {
        const tx = await stakePoolContract.addPool(
            ethers.ZeroAddress,           // _stTokenAddress: address(0) 表示ETH
            ethers.parseUnits("100", 0),  // _poolWeight: 权重100
            ethers.parseEther("0.001"),   // _minDepositAmount: 最小质押0.001 ETH
            200,                          // _unstakeLockedBlocks: 解质押锁定200个区块
            false                         // _withUpdate: 不需要更新其他池
        );
        
        await tx.wait();
        log("✅ ETH质押池创建成功!");
        log("池ID: 0");
        log("质押代币: ETH (原生代币)");
        log("池权重: 100");
        log("最小质押: 0.001 ETH");
        log("解质押锁定: 200 区块");
        
    } catch (error) {
        log("❌ 创建ETH质押池失败:", error.message);
    }
    
    // 给MetaNode代币合约转移一些代币用于奖励分发
    log("\n准备奖励代币...");
    try {
        const metaNodeContract = await ethers.getContractAt("MetaNodeToken", metaNodeToken.address);
        
        // 转移1,000,000个MetaNode代币到StakePool合约作为奖励
        const rewardAmount = ethers.parseEther("1000000");  // 1,000,000 META
        const tx = await metaNodeContract.transfer(stakePool.address, rewardAmount);
        await tx.wait();
        
        log("✅ 奖励代币转移成功!");
        log("转移数量: 1,000,000 META");
        log("转移到: StakePool 合约");
        
    } catch (error) {
        log("❌ 转移奖励代币失败:", error.message);
    }
    
    // 如果不在开发链上且有Etherscan API密钥，则验证合约
    if (!developmentChains.includes(network.name) && process.env.ETHERSCAN_API_KEY) {
        log("\n等待区块确认后验证合约...");
        
        // 验证实现合约
        if (stakePool.implementation) {
            await verify(stakePool.implementation, []);
        }
        
        // 验证代理合约（如果需要的话）
        // await verify(stakePool.address, []);
    }
    
    // 打印完成信息
    log("\n📋 部署摘要:");
    log("StakePool 代理地址:", stakePool.address);
    log("StakePool 实现地址:", stakePool.implementation || "N/A");
    log("MetaNode Token 地址:", metaNodeToken.address);
    log("默认ETH池已创建: Pool ID 0");
    log("奖励代币已准备: 1,000,000 META");
    
    // 打印分隔线
    log("----------------------------------------------------");
};

// 设置部署标签，可以用于选择性部署
module.exports.tags = ["all", "stakepool", "main"];

// 设置部署依赖，StakePool依赖MetaNodeToken
module.exports.dependencies = ["metanode"]; 