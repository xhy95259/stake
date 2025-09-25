/**
 * @title 简化部署脚本
 * @dev 用于快速测试和演示的简化版本
 */

const { ethers, upgrades } = require("hardhat");

async function main() {
    console.log("🚀 开始简化部署测试...\n");
    
    // 获取部署者账户
    const [deployer] = await ethers.getSigners();
    console.log("📝 部署者地址:", deployer.address);
    console.log("💰 部署者余额:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH\n");
    
    // 1. 部署MetaNode代币
    console.log("📋 部署MetaNode代币...");
    const MetaNodeToken = await ethers.getContractFactory("MetaNodeToken");
    const metaNodeToken = await MetaNodeToken.deploy(deployer.address);
    await metaNodeToken.waitForDeployment();
    
    const metaNodeAddress = await metaNodeToken.getAddress();
    console.log("✅ MetaNode代币部署成功!");
    console.log("   📍 地址:", metaNodeAddress);
    console.log("   📊 初始供应:", ethers.formatEther(await metaNodeToken.totalSupply()), "META\n");
    
    // 2. 部署StakePool（可升级）
    console.log("📋 部署StakePool合约...");
    const StakePool = await ethers.getContractFactory("StakePool");
    const stakePool = await upgrades.deployProxy(
        StakePool,
        [metaNodeAddress, deployer.address],
        { initializer: "initialize" }
    );
    await stakePool.waitForDeployment();
    
    const stakePoolAddress = await stakePool.getAddress();
    console.log("✅ StakePool合约部署成功!");
    console.log("   📍 地址:", stakePoolAddress);
    console.log("   🎯 奖励代币:", await stakePool.metaNodeToken());
    console.log("   👑 拥有者:", await stakePool.owner(), "\n");
    
    // 3. 转移奖励代币
    console.log("📋 准备奖励代币...");
    const rewardAmount = ethers.parseEther("100000"); // 10万META
    await metaNodeToken.transfer(stakePoolAddress, rewardAmount);
    console.log("✅ 转移", ethers.formatEther(rewardAmount), "META到质押合约\n");
    
    // 4. 创建ETH质押池
    console.log("📋 创建ETH质押池...");
    await stakePool.addPool(
        ethers.ZeroAddress,              // ETH
        100,                             // 权重
        ethers.parseEther("0.01"),       // 最小质押0.01 ETH
        10,                              // 锁定10区块（测试用）
        false
    );
    console.log("✅ ETH质押池创建成功! (池ID: 0)\n");
    
    // 5. 测试质押功能
    console.log("📋 测试质押功能...");
    const stakeAmount = ethers.parseEther("0.1");
    await stakePool.stake(0, stakeAmount, { value: stakeAmount });
    
    const userInfo = await stakePool.userInfo(0, deployer.address);
    console.log("✅ 质押测试成功!");
    console.log("   💰 质押金额:", ethers.formatEther(userInfo.stAmount), "ETH\n");
    
    console.log("🎉 简化部署测试完成!");
    console.log("📍 合约地址摘要:");
    console.log("   MetaNode Token:", metaNodeAddress);
    console.log("   StakePool:", stakePoolAddress);
    console.log("\n💡 您现在可以:");
    console.log("   - 质押更多ETH");
    console.log("   - 等待几个区块后领取奖励");
    console.log("   - 解质押和提取资金");
}

if (require.main === module) {
    main()
        .then(() => process.exit(0))
        .catch((error) => {
            console.error("❌ 部署失败:", error);
            process.exit(1);
        });
}

module.exports = { main }; 