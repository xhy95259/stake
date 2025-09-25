/**
 * @title 完整部署和设置脚本
 * @dev 自动化部署MetaNode代币和StakePool合约，并进行初始配置
 * @notice 这个脚本会部署所有合约并进行基本设置，适用于快速启动系统
 */

// 导入必要的模块
const { ethers, upgrades } = require("hardhat");
const { stakePoolDefaults } = require("../helper-hardhat-config");

// 主要部署函数
async function main() {
    console.log("🚀 开始部署Stake质押系统...\n");
    
    // 获取部署者账户
    const [deployer] = await ethers.getSigners();
    console.log("📝 部署者地址:", deployer.address);
    console.log("💰 部署者余额:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH\n");
    
    // ============ 第一步：部署MetaNode代币 ============
    console.log("📋 第一步：部署MetaNode奖励代币合约...");
    
    const MetaNodeToken = await ethers.getContractFactory("MetaNodeToken");
    const metaNodeToken = await MetaNodeToken.deploy(deployer.address);
    await metaNodeToken.waitForDeployment();
    
    const metaNodeAddress = await metaNodeToken.getAddress();
    console.log("✅ MetaNode代币部署成功!");
    console.log("   📍 合约地址:", metaNodeAddress);
    console.log("   🎫 代币名称:", await metaNodeToken.name());
    console.log("   🏷️  代币符号:", await metaNodeToken.symbol());
    console.log("   📊 初始供应量:", ethers.formatEther(await metaNodeToken.totalSupply()), "META");
    console.log("   📈 最大供应量:", ethers.formatEther(await metaNodeToken.maxSupply()), "META\n");
    
    // ============ 第二步：部署StakePool合约 ============
    console.log("📋 第二步：部署StakePool质押合约（可升级）...");
    
    const StakePool = await ethers.getContractFactory("StakePool");
    const stakePool = await upgrades.deployProxy(
        StakePool,
        [metaNodeAddress, deployer.address],
        { 
            initializer: "initialize",
            kind: "transparent"
        }
    );
    await stakePool.waitForDeployment();
    
    const stakePoolAddress = await stakePool.getAddress();
    console.log("✅ StakePool合约部署成功!");
    console.log("   📍 代理地址:", stakePoolAddress);
    console.log("   🎯 奖励代币:", await stakePool.metaNodeToken());
    console.log("   👑 拥有者:", await stakePool.owner());
    console.log("   🔧 质押功能:", await stakePool.stakeEnabled() ? "启用" : "禁用");
    console.log("   🔓 解质押功能:", await stakePool.unstakeEnabled() ? "启用" : "禁用");
    console.log("   🎁 领奖功能:", await stakePool.claimEnabled() ? "启用" : "禁用\n");
    
    // ============ 第三步：转移奖励代币 ============
    console.log("📋 第三步：为质押合约准备奖励代币...");
    
    const rewardAmount = ethers.parseEther("1000000"); // 100万META作为奖励
    const transferTx = await metaNodeToken.transfer(stakePoolAddress, rewardAmount);
    await transferTx.wait();
    
    const contractBalance = await metaNodeToken.balanceOf(stakePoolAddress);
    console.log("✅ 奖励代币转移成功!");
    console.log("   💰 转移数量:", ethers.formatEther(rewardAmount), "META");
    console.log("   📊 合约余额:", ethers.formatEther(contractBalance), "META\n");
    
    // ============ 第四步：创建默认质押池 ============
    console.log("📋 第四步：创建默认质押池...");
    
    // 创建ETH质押池
    console.log("   🏊 创建ETH质押池...");
    const ethPoolTx = await stakePool.addPool(
        ethers.ZeroAddress,                          // ETH池
        stakePoolDefaults.ETH_POOL.poolWeight,       // 权重100
        ethers.parseEther(stakePoolDefaults.ETH_POOL.minDepositAmount), // 最小质押0.001 ETH
        stakePoolDefaults.ETH_POOL.unstakeLockedBlocks, // 锁定200区块
        false
    );
    await ethPoolTx.wait();
    
    const ethPool = await stakePool.poolInfo(0);
    console.log("   ✅ ETH池创建成功!");
    console.log("      📋 池ID: 0");
    console.log("      💎 质押代币: ETH (原生代币)");
    console.log("      ⚖️  权重:", ethPool.poolWeight.toString());
    console.log("      🎯 最小质押:", ethers.formatEther(ethPool.minDepositAmount), "ETH");
    console.log("      🔒 锁定区块:", ethPool.unstakeLockedBlocks.toString());
    console.log("      ✅ 状态:", ethPool.isActive ? "激活" : "未激活");
    
    // 验证总权重
    const totalWeight = await stakePool.totalPoolWeight();
    console.log("   📊 总权重:", totalWeight.toString(), "\n");
    
    // ============ 第五步：给部署者一些额外代币用于测试 ============
    console.log("📋 第五步：为测试准备额外代币...");
    
    const testAmount = ethers.parseEther("100000"); // 10万META用于测试
    const mintTx = await metaNodeToken.mint(deployer.address, testAmount);
    await mintTx.wait();
    
    const deployerBalance = await metaNodeToken.balanceOf(deployer.address);
    console.log("✅ 测试代币准备完成!");
    console.log("   💰 部署者余额:", ethers.formatEther(deployerBalance), "META\n");
    
    // ============ 第六步：显示部署摘要 ============
    console.log("🎉 部署完成! 系统摘要:");
    console.log("=" .repeat(60));
    console.log("📍 合约地址:");
    console.log("   MetaNode Token:", metaNodeAddress);
    console.log("   StakePool:", stakePoolAddress);
    console.log("");
    console.log("📊 系统状态:");
    console.log("   MetaNode总供应量:", ethers.formatEther(await metaNodeToken.totalSupply()), "META");
    console.log("   奖励池余额:", ethers.formatEther(contractBalance), "META");
    console.log("   质押池数量:", (await stakePool.poolLength()).toString());
    console.log("   总权重:", totalWeight.toString());
    console.log("");
    console.log("🏊 可用质押池:");
    console.log("   池0: ETH池 (权重:", ethPool.poolWeight.toString(), ", 最小质押:", ethers.formatEther(ethPool.minDepositAmount), "ETH)");
    console.log("");
    
    // ============ 第七步：提供使用示例 ============
    console.log("💡 使用示例:");
    console.log("=" .repeat(60));
    
    console.log("🔐 质押ETH到池0:");
    console.log(`   await stakePool.stake(0, ethers.parseEther("1"), { value: ethers.parseEther("1") });`);
    console.log("");
    
    console.log("🎁 查看待领取奖励:");
    console.log(`   const pending = await stakePool.pendingMetaNode(0, "${deployer.address}");`);
    console.log(`   console.log("待领取:", ethers.formatEther(pending), "META");`);
    console.log("");
    
    console.log("💰 领取奖励:");
    console.log(`   await stakePool.claim(0);`);
    console.log("");
    
    console.log("🔓 解质押:");
    console.log(`   await stakePool.unstake(0, ethers.parseEther("0.5"));`);
    console.log("");
    
    console.log("📤 提取解质押的代币:");
    console.log(`   await stakePool.withdraw(0);`);
    console.log("");
    
    // ============ 第八步：验证设置 ============
    console.log("🔍 验证系统设置...");
    
    // 验证合约状态
    const checks = [
        {
            name: "MetaNode代币合约",
            condition: metaNodeAddress !== ethers.ZeroAddress,
            value: metaNodeAddress
        },
        {
            name: "StakePool合约",
            condition: stakePoolAddress !== ethers.ZeroAddress,
            value: stakePoolAddress
        },
        {
            name: "奖励代币配置",
            condition: (await stakePool.metaNodeToken()) === metaNodeAddress,
            value: await stakePool.metaNodeToken()
        },
        {
            name: "合约拥有者",
            condition: (await stakePool.owner()) === deployer.address,
            value: await stakePool.owner()
        },
        {
            name: "奖励池余额",
            condition: contractBalance > 0,
            value: ethers.formatEther(contractBalance) + " META"
        },
        {
            name: "质押池数量",
            condition: (await stakePool.poolLength()) > 0,
            value: (await stakePool.poolLength()).toString()
        }
    ];
    
    console.log("");
    for (const check of checks) {
        const status = check.condition ? "✅" : "❌";
        console.log(`${status} ${check.name}: ${check.value}`);
    }
    
    console.log("");
    console.log("🎊 Stake质押系统部署和配置完成!");
    console.log("🚀 系统已准备就绪，可以开始质押!");
    
    // 返回部署的合约地址
    return {
        metaNodeToken: metaNodeAddress,
        stakePool: stakePoolAddress
    };
}

// 执行部署脚本
if (require.main === module) {
    main()
        .then((addresses) => {
            console.log("\n📋 部署地址摘要:");
            console.log("MetaNode Token:", addresses.metaNodeToken);
            console.log("StakePool:", addresses.stakePool);
            process.exit(0);
        })
        .catch((error) => {
            console.error("\n❌ 部署失败:");
            console.error(error);
            process.exit(1);
        });
}

// 导出主函数供其他脚本使用
module.exports = { main }; 