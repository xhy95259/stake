/**
 * @title 合约验证工具
 * @dev 用于在Etherscan等区块链浏览器上验证合约源代码
 * @notice 这个工具提供了自动化的合约验证功能，支持重试和错误处理
 */

// 导入必要的模块
const { run, network } = require("hardhat");
const { verificationConfig } = require("../helper-hardhat-config");

/**
 * @dev 验证合约源代码
 * @param contractAddress 合约地址
 * @param args 构造函数参数数组
 * @param contractName 合约名称（可选）
 * @param retryCount 当前重试次数（内部使用）
 */
async function verify(contractAddress, args, contractName = "", retryCount = 0) {
    // 检查是否需要验证当前网络
    if (!verificationConfig.VERIFY_NETWORKS.includes(network.name)) {
        console.log(`跳过验证：${network.name} 网络不在验证列表中`);
        return;
    }

    // 检查是否有Etherscan API密钥
    if (!process.env.ETHERSCAN_API_KEY) {
        console.log("❌ 验证失败：未设置 ETHERSCAN_API_KEY 环境变量");
        return;
    }

    console.log(`\n🔍 开始验证合约${contractName ? ` ${contractName}` : ""}...`);
    console.log(`合约地址: ${contractAddress}`);
    console.log(`网络: ${network.name}`);
    console.log(`构造参数: ${args.length > 0 ? JSON.stringify(args) : "无"}`);

    try {
        // 等待一段时间再验证，确保合约已被区块链网络确认
        if (retryCount === 0) {
            console.log(`等待 ${verificationConfig.VERIFICATION_DELAY / 1000} 秒后开始验证...`);
            await new Promise(resolve => setTimeout(resolve, verificationConfig.VERIFICATION_DELAY));
        }

        // 调用hardhat的verify任务
        await run("verify:verify", {
            address: contractAddress,
            constructorArguments: args,
        });

        console.log(`✅ 合约验证成功！`);
        console.log(`📍 查看验证结果: ${getExplorerUrl(contractAddress)}`);

    } catch (error) {
        // 处理各种验证错误
        const errorMessage = error.message || error.toString();
        
        if (errorMessage.toLowerCase().includes("already verified")) {
            // 合约已经验证过
            console.log("✅ 合约已经验证过了");
            console.log(`📍 查看合约: ${getExplorerUrl(contractAddress)}`);
            return;
        }

        if (errorMessage.toLowerCase().includes("does not have bytecode")) {
            // 合约地址无效或合约未部署
            console.log("❌ 验证失败：合约地址无效或合约未正确部署");
            return;
        }

        if (errorMessage.toLowerCase().includes("rate limit") || 
            errorMessage.toLowerCase().includes("timeout") ||
            errorMessage.toLowerCase().includes("network")) {
            // 网络错误或速率限制，可以重试
            if (retryCount < verificationConfig.MAX_RETRIES) {
                console.log(`⚠️  验证失败，正在重试 (${retryCount + 1}/${verificationConfig.MAX_RETRIES})...`);
                console.log(`错误信息: ${errorMessage}`);
                
                // 等待更长时间后重试
                const retryDelay = verificationConfig.VERIFICATION_DELAY * (retryCount + 1);
                console.log(`等待 ${retryDelay / 1000} 秒后重试...`);
                await new Promise(resolve => setTimeout(resolve, retryDelay));
                
                return await verify(contractAddress, args, contractName, retryCount + 1);
            } else {
                console.log(`❌ 验证失败：已达到最大重试次数 (${verificationConfig.MAX_RETRIES})`);
                console.log(`最后错误: ${errorMessage}`);
            }
        } else if (errorMessage.toLowerCase().includes("constructor")) {
            // 构造函数参数错误
            console.log("❌ 验证失败：构造函数参数不匹配");
            console.log(`提供的参数: ${JSON.stringify(args)}`);
            console.log(`错误详情: ${errorMessage}`);
            console.log("💡 请检查构造函数参数是否正确");
        } else {
            // 其他未知错误
            console.log("❌ 验证失败：未知错误");
            console.log(`错误详情: ${errorMessage}`);
        }
    }
}

/**
 * @dev 获取区块链浏览器的合约地址URL
 * @param contractAddress 合约地址
 * @return 区块链浏览器URL
 */
function getExplorerUrl(contractAddress) {
    const baseUrls = {
        mainnet: "https://etherscan.io/address/",
        sepolia: "https://sepolia.etherscan.io/address/",
        goerli: "https://goerli.etherscan.io/address/",
        polygon: "https://polygonscan.com/address/",
        polygonMumbai: "https://mumbai.polygonscan.com/address/",
        bsc: "https://bscscan.com/address/",
        bscTestnet: "https://testnet.bscscan.com/address/",
    };

    const baseUrl = baseUrls[network.name] || "https://etherscan.io/address/";
    return `${baseUrl}${contractAddress}`;
}

/**
 * @dev 批量验证多个合约
 * @param contracts 合约信息数组，每个元素包含 {address, args, name}
 */
async function batchVerify(contracts) {
    console.log(`\n📦 开始批量验证 ${contracts.length} 个合约...`);

    for (let i = 0; i < contracts.length; i++) {
        const contract = contracts[i];
        console.log(`\n--- 验证进度: ${i + 1}/${contracts.length} ---`);
        
        await verify(contract.address, contract.args || [], contract.name || `Contract-${i + 1}`);
        
        // 在合约验证之间添加延迟，避免API速率限制
        if (i < contracts.length - 1) {
            console.log("等待 10 秒后验证下一个合约...");
            await new Promise(resolve => setTimeout(resolve, 10000));
        }
    }

    console.log("\n🎉 批量验证完成！");
}

/**
 * @dev 检查网络是否支持验证
 * @return 是否支持验证
 */
function isVerificationSupported() {
    return verificationConfig.VERIFY_NETWORKS.includes(network.name) && 
           process.env.ETHERSCAN_API_KEY;
}

/**
 * @dev 获取验证状态信息
 * @return 验证配置信息对象
 */
function getVerificationInfo() {
    return {
        currentNetwork: network.name,
        isSupported: isVerificationSupported(),
        hasApiKey: !!process.env.ETHERSCAN_API_KEY,
        supportedNetworks: verificationConfig.VERIFY_NETWORKS,
        explorerUrl: getExplorerUrl("0x0000000000000000000000000000000000000000").replace("0x0000000000000000000000000000000000000000", "")
    };
}

// 导出函数
module.exports = {
    verify,
    batchVerify,
    isVerificationSupported,
    getVerificationInfo,
    getExplorerUrl
}; 