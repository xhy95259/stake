/**
 * @title MetaNode代币合约单元测试
 * @dev 测试MetaNode ERC20代币合约的所有功能
 * @notice 包含代币基本功能、铸造、销毁、权限控制等全面测试
 */

// 导入测试框架和工具
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-network-helpers");

// 描述MetaNode代币测试套件
describe("MetaNodeToken 合约测试", function () {
    
    // ============ 测试数据常量 ============
    
    // 代币基本信息
    const TOKEN_NAME = "MetaNode Token";
    const TOKEN_SYMBOL = "META";
    const TOKEN_DECIMALS = 18;
    
    // 供应量相关常量
    const MAX_SUPPLY = ethers.parseEther("1000000000");        // 10亿代币
    const INITIAL_SUPPLY = ethers.parseEther("10000000");      // 1000万代币初始供应
    
    // 测试数量
    const MINT_AMOUNT = ethers.parseEther("1000");             // 铸造测试数量
    const BURN_AMOUNT = ethers.parseEther("500");              // 销毁测试数量
    const TRANSFER_AMOUNT = ethers.parseEther("100");          // 转账测试数量
    
    // ============ 部署fixture ============
    
    /**
     * @dev 部署MetaNode代币合约的fixture
     * @return 包含合约实例和账户的对象
     */
    async function deployMetaNodeTokenFixture() {
        // 获取测试账户
        const [owner, addr1, addr2, addr3] = await ethers.getSigners();
        
        // 部署MetaNode代币合约
        const MetaNodeToken = await ethers.getContractFactory("MetaNodeToken");
        const metaNodeToken = await MetaNodeToken.deploy(owner.address);
        
        // 等待部署完成
        await metaNodeToken.waitForDeployment();
        
        return {
            metaNodeToken,    // 合约实例
            owner,           // 拥有者账户
            addr1,           // 测试账户1
            addr2,           // 测试账户2
            addr3            // 测试账户3
        };
    }
    
    // ============ 部署和初始化测试 ============
    
    describe("部署和初始化", function () {
        
        it("应该正确部署合约并设置基本信息", async function () {
            // 加载测试环境
            const { metaNodeToken, owner } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 验证代币基本信息
            expect(await metaNodeToken.name()).to.equal(TOKEN_NAME);
            expect(await metaNodeToken.symbol()).to.equal(TOKEN_SYMBOL);
            expect(await metaNodeToken.decimals()).to.equal(TOKEN_DECIMALS);
            
            // 验证供应量信息
            expect(await metaNodeToken.totalSupply()).to.equal(INITIAL_SUPPLY);
            expect(await metaNodeToken.maxSupply()).to.equal(MAX_SUPPLY);
            
            // 验证拥有者信息
            expect(await metaNodeToken.owner()).to.equal(owner.address);
            
            // 验证初始余额
            expect(await metaNodeToken.balanceOf(owner.address)).to.equal(INITIAL_SUPPLY);
        });
        
        it("应该在部署时发出Mint事件", async function () {
            // 获取账户
            const [owner] = await ethers.getSigners();
            
            // 部署合约并检查事件
            const MetaNodeToken = await ethers.getContractFactory("MetaNodeToken");
            const metaNodeToken = await MetaNodeToken.deploy(owner.address);
            
            // 等待部署交易并获取回执
            const receipt = await metaNodeToken.deploymentTransaction().wait();
            
            // 查找Mint事件
            const mintEvent = receipt.logs.find(log => {
                try {
                    const parsedLog = metaNodeToken.interface.parseLog(log);
                    return parsedLog.name === "Mint";
                } catch {
                    return false;
                }
            });
            
            // 验证事件存在
            expect(mintEvent).to.not.be.undefined;
        });
        
        it("不应该接受零地址作为拥有者", async function () {
            // 尝试使用零地址部署合约
            const MetaNodeToken = await ethers.getContractFactory("MetaNodeToken");
            
            await expect(
                MetaNodeToken.deploy(ethers.ZeroAddress)
            ).to.be.reverted;
        });
    });
    
    // ============ ERC20基本功能测试 ============
    
    describe("ERC20 基本功能", function () {
        
        it("应该正确转账代币", async function () {
            // 加载测试环境
            const { metaNodeToken, owner, addr1 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 执行转账
            await expect(
                metaNodeToken.transfer(addr1.address, TRANSFER_AMOUNT)
            ).to.emit(metaNodeToken, "Transfer")
             .withArgs(owner.address, addr1.address, TRANSFER_AMOUNT);
            
            // 验证余额变化
            expect(await metaNodeToken.balanceOf(addr1.address)).to.equal(TRANSFER_AMOUNT);
            expect(await metaNodeToken.balanceOf(owner.address)).to.equal(
                INITIAL_SUPPLY - TRANSFER_AMOUNT
            );
        });
        
        it("应该正确处理授权和转账", async function () {
            // 加载测试环境
            const { metaNodeToken, owner, addr1, addr2 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 授权addr1使用owner的代币
            await expect(
                metaNodeToken.approve(addr1.address, TRANSFER_AMOUNT)
            ).to.emit(metaNodeToken, "Approval")
             .withArgs(owner.address, addr1.address, TRANSFER_AMOUNT);
            
            // 验证授权金额
            expect(await metaNodeToken.allowance(owner.address, addr1.address))
                .to.equal(TRANSFER_AMOUNT);
            
            // addr1代表owner转账给addr2
            await expect(
                metaNodeToken.connect(addr1).transferFrom(owner.address, addr2.address, TRANSFER_AMOUNT)
            ).to.emit(metaNodeToken, "Transfer")
             .withArgs(owner.address, addr2.address, TRANSFER_AMOUNT);
            
            // 验证余额和授权变化
            expect(await metaNodeToken.balanceOf(addr2.address)).to.equal(TRANSFER_AMOUNT);
            expect(await metaNodeToken.allowance(owner.address, addr1.address)).to.equal(0);
        });
        
        it("转账金额不足时应该失败", async function () {
            // 加载测试环境
            const { metaNodeToken, addr1, addr2 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // addr1尝试转账（余额为0）
            await expect(
                metaNodeToken.connect(addr1).transfer(addr2.address, TRANSFER_AMOUNT)
            ).to.be.revertedWithCustomError(metaNodeToken, "ERC20InsufficientBalance");
        });
        
        it("不应该转账到合约自身", async function () {
            // 加载测试环境
            const { metaNodeToken, owner } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 尝试转账到合约自身
            await expect(
                metaNodeToken.transfer(await metaNodeToken.getAddress(), TRANSFER_AMOUNT)
            ).to.be.revertedWith("MetaNodeToken: Cannot transfer to contract itself");
        });
    });
    
    // ============ 铸造功能测试 ============
    
    describe("铸造功能", function () {
        
        it("拥有者应该能够铸造代币", async function () {
            // 加载测试环境
            const { metaNodeToken, owner, addr1 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 记录铸造前的供应量
            const totalSupplyBefore = await metaNodeToken.totalSupply();
            
            // 执行铸造
            await expect(
                metaNodeToken.mint(addr1.address, MINT_AMOUNT)
            ).to.emit(metaNodeToken, "Mint")
             .withArgs(addr1.address, MINT_AMOUNT)
             .and.to.emit(metaNodeToken, "Transfer")
             .withArgs(ethers.ZeroAddress, addr1.address, MINT_AMOUNT);
            
            // 验证铸造结果
            expect(await metaNodeToken.balanceOf(addr1.address)).to.equal(MINT_AMOUNT);
            expect(await metaNodeToken.totalSupply()).to.equal(totalSupplyBefore + MINT_AMOUNT);
        });
        
        it("非拥有者不应该能够铸造代币", async function () {
            // 加载测试环境
            const { metaNodeToken, addr1, addr2 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 非拥有者尝试铸造
            await expect(
                metaNodeToken.connect(addr1).mint(addr2.address, MINT_AMOUNT)
            ).to.be.revertedWithCustomError(metaNodeToken, "OwnableUnauthorizedAccount")
             .withArgs(addr1.address);
        });
        
        it("不应该铸造到零地址", async function () {
            // 加载测试环境
            const { metaNodeToken } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 尝试铸造到零地址
            await expect(
                metaNodeToken.mint(ethers.ZeroAddress, MINT_AMOUNT)
            ).to.be.revertedWith("MetaNodeToken: Cannot mint to zero address");
        });
        
        it("不应该铸造零数量的代币", async function () {
            // 加载测试环境
            const { metaNodeToken, addr1 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 尝试铸造零数量
            await expect(
                metaNodeToken.mint(addr1.address, 0)
            ).to.be.revertedWith("MetaNodeToken: Amount must be greater than 0");
        });
        
        it("不应该超过最大供应量铸造", async function () {
            // 加载测试环境
            const { metaNodeToken, addr1 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 计算超过最大供应量的数量
            const currentSupply = await metaNodeToken.totalSupply();
            const excessiveAmount = MAX_SUPPLY - currentSupply + ethers.parseEther("1");
            
            // 尝试铸造超量代币
            await expect(
                metaNodeToken.mint(addr1.address, excessiveAmount)
            ).to.be.revertedWith("MetaNodeToken: Exceeds maximum supply");
        });
        
        it("应该正确处理批量铸造", async function () {
            // 加载测试环境
            const { metaNodeToken, addr1, addr2, addr3 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 准备批量铸造数据
            const recipients = [addr1.address, addr2.address, addr3.address];
            const amounts = [
                ethers.parseEther("100"),
                ethers.parseEther("200"),
                ethers.parseEther("300")
            ];
            
            // 记录铸造前供应量
            const totalSupplyBefore = await metaNodeToken.totalSupply();
            
            // 执行批量铸造
            await metaNodeToken.batchMint(recipients, amounts);
            
            // 验证结果
            expect(await metaNodeToken.balanceOf(addr1.address)).to.equal(amounts[0]);
            expect(await metaNodeToken.balanceOf(addr2.address)).to.equal(amounts[1]);
            expect(await metaNodeToken.balanceOf(addr3.address)).to.equal(amounts[2]);
            
            const expectedTotalSupply = totalSupplyBefore + amounts[0] + amounts[1] + amounts[2];
            expect(await metaNodeToken.totalSupply()).to.equal(expectedTotalSupply);
        });
        
        it("批量铸造时数组长度不匹配应该失败", async function () {
            // 加载测试环境
            const { metaNodeToken, addr1 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 准备不匹配的数组
            const recipients = [addr1.address];
            const amounts = [ethers.parseEther("100"), ethers.parseEther("200")];
            
            // 尝试批量铸造
            await expect(
                metaNodeToken.batchMint(recipients, amounts)
            ).to.be.revertedWith("MetaNodeToken: Arrays length mismatch");
        });
    });
    
    // ============ 销毁功能测试 ============
    
    describe("销毁功能", function () {
        
        it("拥有者应该能够销毁自己的代币", async function () {
            // 加载测试环境
            const { metaNodeToken, owner } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 记录销毁前的余额和供应量
            const balanceBefore = await metaNodeToken.balanceOf(owner.address);
            const totalSupplyBefore = await metaNodeToken.totalSupply();
            
            // 执行销毁
            await expect(
                metaNodeToken.burn(BURN_AMOUNT)
            ).to.emit(metaNodeToken, "Burn")
             .withArgs(owner.address, BURN_AMOUNT)
             .and.to.emit(metaNodeToken, "Transfer")
             .withArgs(owner.address, ethers.ZeroAddress, BURN_AMOUNT);
            
            // 验证销毁结果
            expect(await metaNodeToken.balanceOf(owner.address)).to.equal(balanceBefore - BURN_AMOUNT);
            expect(await metaNodeToken.totalSupply()).to.equal(totalSupplyBefore - BURN_AMOUNT);
        });
        
        it("非拥有者不应该能够调用burn函数", async function () {
            // 加载测试环境
            const { metaNodeToken, addr1 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 非拥有者尝试销毁
            await expect(
                metaNodeToken.connect(addr1).burn(BURN_AMOUNT)
            ).to.be.revertedWithCustomError(metaNodeToken, "OwnableUnauthorizedAccount")
             .withArgs(addr1.address);
        });
        
        it("不应该销毁零数量的代币", async function () {
            // 加载测试环境
            const { metaNodeToken } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 尝试销毁零数量
            await expect(
                metaNodeToken.burn(0)
            ).to.be.revertedWith("MetaNodeToken: Amount must be greater than 0");
        });
        
        it("余额不足时不应该能够销毁", async function () {
            // 加载测试环境
            const { metaNodeToken, owner } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 尝试销毁超过余额的数量
            const balance = await metaNodeToken.balanceOf(owner.address);
            const excessiveAmount = balance + ethers.parseEther("1");
            
            await expect(
                metaNodeToken.burn(excessiveAmount)
            ).to.be.revertedWith("MetaNodeToken: Insufficient balance to burn");
        });
        
        it("拥有者应该能够从指定地址销毁代币", async function () {
            // 加载测试环境
            const { metaNodeToken, owner, addr1 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 先给addr1一些代币
            await metaNodeToken.mint(addr1.address, MINT_AMOUNT);
            
            // 记录销毁前状态
            const balanceBefore = await metaNodeToken.balanceOf(addr1.address);
            const totalSupplyBefore = await metaNodeToken.totalSupply();
            
            // 从addr1销毁代币
            await expect(
                metaNodeToken.burnFrom(addr1.address, BURN_AMOUNT)
            ).to.emit(metaNodeToken, "Burn")
             .withArgs(addr1.address, BURN_AMOUNT);
            
            // 验证销毁结果
            expect(await metaNodeToken.balanceOf(addr1.address)).to.equal(balanceBefore - BURN_AMOUNT);
            expect(await metaNodeToken.totalSupply()).to.equal(totalSupplyBefore - BURN_AMOUNT);
        });
        
        it("不应该从零地址销毁代币", async function () {
            // 加载测试环境
            const { metaNodeToken } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 尝试从零地址销毁
            await expect(
                metaNodeToken.burnFrom(ethers.ZeroAddress, BURN_AMOUNT)
            ).to.be.revertedWith("MetaNodeToken: Cannot burn from zero address");
        });
    });
    
    // ============ 视图函数测试 ============
    
    describe("视图函数", function () {
        
        it("应该正确返回最大供应量", async function () {
            // 加载测试环境
            const { metaNodeToken } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 验证最大供应量
            expect(await metaNodeToken.maxSupply()).to.equal(MAX_SUPPLY);
        });
        
        it("应该正确计算剩余可铸造数量", async function () {
            // 加载测试环境
            const { metaNodeToken } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 获取当前供应量和剩余可铸造数量
            const currentSupply = await metaNodeToken.totalSupply();
            const remainingMintable = await metaNodeToken.remainingMintable();
            
            // 验证计算结果
            expect(remainingMintable).to.equal(MAX_SUPPLY - currentSupply);
        });
        
        it("应该正确检查是否可以铸造指定数量", async function () {
            // 加载测试环境
            const { metaNodeToken } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 检查可以铸造的数量
            const validAmount = ethers.parseEther("1000");
            expect(await metaNodeToken.canMint(validAmount)).to.be.true;
            
            // 检查超过限制的数量
            const currentSupply = await metaNodeToken.totalSupply();
            const excessiveAmount = MAX_SUPPLY - currentSupply + ethers.parseEther("1");
            expect(await metaNodeToken.canMint(excessiveAmount)).to.be.false;
        });
        
        it("铸造后剩余可铸造数量应该正确更新", async function () {
            // 加载测试环境
            const { metaNodeToken, addr1 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 记录铸造前的剩余数量
            const remainingBefore = await metaNodeToken.remainingMintable();
            
            // 执行铸造
            await metaNodeToken.mint(addr1.address, MINT_AMOUNT);
            
            // 验证剩余数量更新
            const remainingAfter = await metaNodeToken.remainingMintable();
            expect(remainingAfter).to.equal(remainingBefore - MINT_AMOUNT);
        });
    });
    
    // ============ 权限控制测试 ============
    
    describe("权限控制", function () {
        
        it("应该正确转移所有权", async function () {
            // 加载测试环境
            const { metaNodeToken, owner, addr1 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 转移所有权
            await expect(
                metaNodeToken.transferOwnership(addr1.address)
            ).to.emit(metaNodeToken, "OwnershipTransferred")
             .withArgs(owner.address, addr1.address);
            
            // 验证新拥有者
            expect(await metaNodeToken.owner()).to.equal(addr1.address);
            
            // 验证新拥有者可以铸造
            await expect(
                metaNodeToken.connect(addr1).mint(addr1.address, MINT_AMOUNT)
            ).to.not.be.reverted;
            
            // 验证原拥有者不能再铸造
            await expect(
                metaNodeToken.mint(owner.address, MINT_AMOUNT)
            ).to.be.revertedWithCustomError(metaNodeToken, "OwnableUnauthorizedAccount");
        });
        
        it("非拥有者不应该能够转移所有权", async function () {
            // 加载测试环境
            const { metaNodeToken, addr1, addr2 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 非拥有者尝试转移所有权
            await expect(
                metaNodeToken.connect(addr1).transferOwnership(addr2.address)
            ).to.be.revertedWithCustomError(metaNodeToken, "OwnableUnauthorizedAccount")
             .withArgs(addr1.address);
        });
        
        it("应该能够放弃所有权", async function () {
            // 加载测试环境
            const { metaNodeToken, owner } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 放弃所有权
            await expect(
                metaNodeToken.renounceOwnership()
            ).to.emit(metaNodeToken, "OwnershipTransferred")
             .withArgs(owner.address, ethers.ZeroAddress);
            
            // 验证没有拥有者
            expect(await metaNodeToken.owner()).to.equal(ethers.ZeroAddress);
            
            // 验证没有人可以铸造
            await expect(
                metaNodeToken.mint(owner.address, MINT_AMOUNT)
            ).to.be.revertedWithCustomError(metaNodeToken, "OwnableUnauthorizedAccount");
        });
    });
    
    // ============ 边界条件测试 ============
    
    describe("边界条件", function () {
        
        it("应该能够铸造到最大供应量", async function () {
            // 加载测试环境
            const { metaNodeToken, addr1 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 计算可铸造的最大数量
            const currentSupply = await metaNodeToken.totalSupply();
            const maxMintAmount = MAX_SUPPLY - currentSupply;
            
            // 铸造到最大供应量
            await metaNodeToken.mint(addr1.address, maxMintAmount);
            
            // 验证达到最大供应量
            expect(await metaNodeToken.totalSupply()).to.equal(MAX_SUPPLY);
            expect(await metaNodeToken.remainingMintable()).to.equal(0);
            expect(await metaNodeToken.canMint(1)).to.be.false;
        });
        
        it("达到最大供应量后不应该能够再铸造", async function () {
            // 加载测试环境
            const { metaNodeToken, addr1 } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 铸造到最大供应量
            const currentSupply = await metaNodeToken.totalSupply();
            const maxMintAmount = MAX_SUPPLY - currentSupply;
            await metaNodeToken.mint(addr1.address, maxMintAmount);
            
            // 尝试再铸造
            await expect(
                metaNodeToken.mint(addr1.address, 1)
            ).to.be.revertedWith("MetaNodeToken: Exceeds maximum supply");
        });
        
        it("应该能够销毁所有代币", async function () {
            // 加载测试环境
            const { metaNodeToken, owner } = await loadFixture(deployMetaNodeTokenFixture);
            
            // 销毁所有代币
            const totalSupply = await metaNodeToken.totalSupply();
            await metaNodeToken.burn(totalSupply);
            
            // 验证全部销毁
            expect(await metaNodeToken.totalSupply()).to.equal(0);
            expect(await metaNodeToken.balanceOf(owner.address)).to.equal(0);
            expect(await metaNodeToken.remainingMintable()).to.equal(MAX_SUPPLY);
        });
    });
}); 