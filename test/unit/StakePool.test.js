/**
 * @title StakePool质押合约单元测试
 * @dev 测试StakePool质押合约的所有功能
 * @notice 包含质押、解质押、奖励分发、池管理等全面测试
 */

// 导入测试框架和工具
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time, mine } = require("@nomicfoundation/hardhat-network-helpers");

// 描述StakePool测试套件
describe("StakePool 合约测试", function () {
    
    // ============ 测试数据常量 ============
    
    // 测试数量
    const INITIAL_META_SUPPLY = ethers.parseEther("10000000");    // MetaNode初始供应量
    const REWARD_AMOUNT = ethers.parseEther("1000000");          // 奖励代币数量
    const STAKE_AMOUNT = ethers.parseEther("1");                 // 质押数量 1 ETH
    const MIN_DEPOSIT = ethers.parseEther("0.001");              // 最小质押数量
    const POOL_WEIGHT = 100;                                     // 池权重
    const UNSTAKE_LOCKED_BLOCKS = 10;                           // 解质押锁定区块数（测试用较小值）
    
    // MetaNode每区块奖励数量
    const META_NODE_PER_BLOCK = ethers.parseEther("1");
    
    // ============ 部署fixture ============
    
    /**
     * @dev 部署完整测试环境的fixture
     * @return 包含所有合约实例和账户的对象
     */
    async function deployStakePoolFixture() {
        // 获取测试账户
        const [owner, user1, user2, user3] = await ethers.getSigners();
        
        // 1. 部署MetaNode代币合约
        const MetaNodeToken = await ethers.getContractFactory("MetaNodeToken");
        const metaNodeToken = await MetaNodeToken.deploy(owner.address);
        await metaNodeToken.waitForDeployment();
        
        // 2. 部署StakePool合约（可升级）
        const StakePool = await ethers.getContractFactory("StakePool");
        const stakePool = await upgrades.deployProxy(
            StakePool,
            [await metaNodeToken.getAddress(), owner.address],
            { initializer: "initialize" }
        );
        await stakePool.waitForDeployment();
        
        // 3. 转移奖励代币到StakePool合约
        await metaNodeToken.transfer(await stakePool.getAddress(), REWARD_AMOUNT);
        
        // 4. 添加默认ETH质押池
        await stakePool.addPool(
            ethers.ZeroAddress,      // ETH池
            POOL_WEIGHT,             // 权重
            MIN_DEPOSIT,             // 最小质押量
            UNSTAKE_LOCKED_BLOCKS,   // 锁定区块数
            false                    // 不更新其他池
        );
        
        return {
            stakePool,
            metaNodeToken,
            owner,
            user1,
            user2,
            user3
        };
    }
    
    /**
     * @dev 部署包含ERC20代币池的测试环境
     * @return 包含ERC20代币和质押池的测试环境
     */
    async function deployWithERC20PoolFixture() {
        // 先部署基础环境
        const fixtures = await deployStakePoolFixture();
        
        // 部署测试用的ERC20代币
        const TestToken = await ethers.getContractFactory("MetaNodeToken"); // 复用MetaNode代币作为测试代币
        const testToken = await TestToken.deploy(fixtures.owner.address);
        await testToken.waitForDeployment();
        
        // 给用户一些测试代币
        const userTokenAmount = ethers.parseEther("10000");
        await testToken.mint(fixtures.user1.address, userTokenAmount);
        await testToken.mint(fixtures.user2.address, userTokenAmount);
        
        // 添加ERC20代币质押池
        await fixtures.stakePool.addPool(
            await testToken.getAddress(),  // ERC20代币地址
            50,                            // 权重50
            ethers.parseEther("100"),      // 最小质押100代币
            UNSTAKE_LOCKED_BLOCKS,         // 锁定区块数
            false                          // 不更新其他池
        );
        
        return {
            ...fixtures,
            testToken,
            userTokenAmount
        };
    }
    
    // ============ 部署和初始化测试 ============
    
    describe("部署和初始化", function () {
        
        it("应该正确部署并初始化合约", async function () {
            // 加载测试环境
            const { stakePool, metaNodeToken, owner } = await loadFixture(deployStakePoolFixture);
            
            // 验证基本配置
            expect(await stakePool.metaNodeToken()).to.equal(await metaNodeToken.getAddress());
            expect(await stakePool.owner()).to.equal(owner.address);
            
            // 验证功能开关
            expect(await stakePool.stakeEnabled()).to.be.true;
            expect(await stakePool.unstakeEnabled()).to.be.true;
            expect(await stakePool.claimEnabled()).to.be.true;
            
            // 验证池数量
            expect(await stakePool.poolLength()).to.equal(1);
            
            // 验证总权重
            expect(await stakePool.totalPoolWeight()).to.equal(POOL_WEIGHT);
        });
        
        it("应该正确创建默认ETH池", async function () {
            // 加载测试环境
            const { stakePool } = await loadFixture(deployStakePoolFixture);
            
            // 获取池信息
            const poolInfo = await stakePool.poolInfo(0);
            
            // 验证池配置
            expect(poolInfo.stTokenAddress).to.equal(ethers.ZeroAddress);
            expect(poolInfo.poolWeight).to.equal(POOL_WEIGHT);
            expect(poolInfo.minDepositAmount).to.equal(MIN_DEPOSIT);
            expect(poolInfo.unstakeLockedBlocks).to.equal(UNSTAKE_LOCKED_BLOCKS);
            expect(poolInfo.isActive).to.be.true;
            expect(poolInfo.stTokenAmount).to.equal(0);
            expect(poolInfo.accMetaNodePerST).to.equal(0);
        });
        
        it("不应该接受无效的初始化参数", async function () {
            // 获取账户
            const [owner] = await ethers.getSigners();
            
            // 部署MetaNode代币
            const MetaNodeToken = await ethers.getContractFactory("MetaNodeToken");
            const metaNodeToken = await MetaNodeToken.deploy(owner.address);
            
            // 尝试使用无效参数初始化
            const StakePool = await ethers.getContractFactory("StakePool");
            
            // 零地址的MetaNode代币
            await expect(
                upgrades.deployProxy(
                    StakePool,
                    [ethers.ZeroAddress, owner.address],
                    { initializer: "initialize" }
                )
            ).to.be.revertedWith("StakePool: Invalid MetaNode token address");
            
            // 零地址的拥有者
            await expect(
                upgrades.deployProxy(
                    StakePool,
                    [await metaNodeToken.getAddress(), ethers.ZeroAddress],
                    { initializer: "initialize" }
                )
            ).to.be.revertedWith("StakePool: Invalid owner address");
        });
    });
    
    // ============ 池管理测试 ============
    
    describe("池管理", function () {
        
        it("拥有者应该能够添加新池", async function () {
            // 加载测试环境
            const { stakePool, owner } = await loadFixture(deployWithERC20PoolFixture);
            
            // 验证池数量增加
            expect(await stakePool.poolLength()).to.equal(2);
            
            // 验证新池信息
            const poolInfo = await stakePool.poolInfo(1);
            expect(poolInfo.poolWeight).to.equal(50);
            expect(poolInfo.isActive).to.be.true;
            
            // 验证总权重更新
            expect(await stakePool.totalPoolWeight()).to.equal(POOL_WEIGHT + 50);
        });
        
        it("非拥有者不应该能够添加池", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 非拥有者尝试添加池
            await expect(
                stakePool.connect(user1).addPool(
                    ethers.ZeroAddress,
                    100,
                    MIN_DEPOSIT,
                    UNSTAKE_LOCKED_BLOCKS,
                    false
                )
            ).to.be.revertedWithCustomError(stakePool, "OwnableUnauthorizedAccount")
             .withArgs(user1.address);
        });
        
        it("应该拒绝无效的池参数", async function () {
            // 加载测试环境
            const { stakePool } = await loadFixture(deployStakePoolFixture);
            
            // 零权重
            await expect(
                stakePool.addPool(
                    ethers.ZeroAddress,
                    0,                    // 无效权重
                    MIN_DEPOSIT,
                    UNSTAKE_LOCKED_BLOCKS,
                    false
                )
            ).to.be.revertedWith("StakePool: Pool weight must be greater than 0");
            
            // 零锁定区块数
            await expect(
                stakePool.addPool(
                    ethers.ZeroAddress,
                    100,
                    MIN_DEPOSIT,
                    0,                    // 无效锁定区块数
                    false
                )
            ).to.be.revertedWith("StakePool: Unstake locked blocks must be greater than 0");
        });
        
        it("拥有者应该能够更新池配置", async function () {
            // 加载测试环境
            const { stakePool } = await loadFixture(deployStakePoolFixture);
            
            // 更新池配置
            const newWeight = 200;
            const newMinDeposit = ethers.parseEther("0.01");
            const newLockBlocks = 20;
            
            await expect(
                stakePool.updatePool(0, newWeight, newMinDeposit, newLockBlocks, false)
            ).to.emit(stakePool, "PoolUpdated")
             .withArgs(0, newWeight, newMinDeposit, newLockBlocks);
            
            // 验证更新结果
            const poolInfo = await stakePool.poolInfo(0);
            expect(poolInfo.poolWeight).to.equal(newWeight);
            expect(poolInfo.minDepositAmount).to.equal(newMinDeposit);
            expect(poolInfo.unstakeLockedBlocks).to.equal(newLockBlocks);
            
            // 验证总权重更新
            expect(await stakePool.totalPoolWeight()).to.equal(newWeight);
        });
        
        it("拥有者应该能够设置池激活状态", async function () {
            // 加载测试环境
            const { stakePool } = await loadFixture(deployStakePoolFixture);
            
            // 禁用池
            await stakePool.setPoolActive(0, false);
            
            // 验证池被禁用
            const poolInfo = await stakePool.poolInfo(0);
            expect(poolInfo.isActive).to.be.false;
            
            // 重新启用池
            await stakePool.setPoolActive(0, true);
            
            // 验证池被重新启用
            const poolInfoAfter = await stakePool.poolInfo(0);
            expect(poolInfoAfter.isActive).to.be.true;
        });
    });
    
    // ============ 质押功能测试 ============
    
    describe("质押功能", function () {
        
        it("用户应该能够质押ETH", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 执行质押
            await expect(
                stakePool.connect(user1).stake(0, STAKE_AMOUNT, { value: STAKE_AMOUNT })
            ).to.emit(stakePool, "Stake")
             .withArgs(user1.address, 0, STAKE_AMOUNT);
            
            // 验证用户信息
            const userInfo = await stakePool.userInfo(0, user1.address);
            expect(userInfo.stAmount).to.equal(STAKE_AMOUNT);
            
            // 验证池信息
            const poolInfo = await stakePool.poolInfo(0);
            expect(poolInfo.stTokenAmount).to.equal(STAKE_AMOUNT);
        });
        
        it("用户应该能够质押ERC20代币", async function () {
            // 加载测试环境
            const { stakePool, testToken, user1 } = await loadFixture(deployWithERC20PoolFixture);
            
            // 授权质押合约使用代币
            const stakeAmount = ethers.parseEther("1000");
            await testToken.connect(user1).approve(await stakePool.getAddress(), stakeAmount);
            
            // 执行质押
            await expect(
                stakePool.connect(user1).stake(1, stakeAmount)
            ).to.emit(stakePool, "Stake")
             .withArgs(user1.address, 1, stakeAmount);
            
            // 验证用户信息
            const userInfo = await stakePool.userInfo(1, user1.address);
            expect(userInfo.stAmount).to.equal(stakeAmount);
            
            // 验证代币转移
            expect(await testToken.balanceOf(user1.address)).to.equal(
                await loadFixture(deployWithERC20PoolFixture).then(f => f.userTokenAmount) - stakeAmount
            );
        });
        
        it("质押金额低于最小值时应该失败", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 尝试质押低于最小金额
            const lowAmount = MIN_DEPOSIT - BigInt(1);
            
            await expect(
                stakePool.connect(user1).stake(0, lowAmount, { value: lowAmount })
            ).to.be.revertedWith("StakePool: Amount below minimum deposit");
        });
        
        it("ETH质押时发送金额不匹配应该失败", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 发送的ETH与参数不匹配
            await expect(
                stakePool.connect(user1).stake(0, STAKE_AMOUNT, { value: STAKE_AMOUNT + BigInt(1) })
            ).to.be.revertedWith("StakePool: ETH amount mismatch");
        });
        
        it("ERC20质押时发送ETH应该失败", async function () {
            // 加载测试环境
            const { stakePool, testToken, user1 } = await loadFixture(deployWithERC20PoolFixture);
            
            // 授权代币
            const stakeAmount = ethers.parseEther("1000");
            await testToken.connect(user1).approve(await stakePool.getAddress(), stakeAmount);
            
            // 尝试在ERC20池中发送ETH
            await expect(
                stakePool.connect(user1).stake(1, stakeAmount, { value: ethers.parseEther("0.1") })
            ).to.be.revertedWith("StakePool: Should not send ETH");
        });
        
        it("质押到无效池应该失败", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 尝试质押到不存在的池
            await expect(
                stakePool.connect(user1).stake(999, STAKE_AMOUNT, { value: STAKE_AMOUNT })
            ).to.be.revertedWith("StakePool: Invalid pool ID");
        });
        
        it("质押功能被禁用时应该失败", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 禁用质押功能
            await stakePool.setStakeEnabled(false);
            
            // 尝试质押
            await expect(
                stakePool.connect(user1).stake(0, STAKE_AMOUNT, { value: STAKE_AMOUNT })
            ).to.be.revertedWith("StakePool: Stake is disabled");
        });
    });
    
    // ============ 解质押功能测试 ============
    
    describe("解质押功能", function () {
        
        // 辅助函数：进行质押设置
        async function setupStake() {
            const fixtures = await loadFixture(deployStakePoolFixture);
            const { stakePool, user1 } = fixtures;
            
            // 用户先质押
            await stakePool.connect(user1).stake(0, STAKE_AMOUNT, { value: STAKE_AMOUNT });
            
            return fixtures;
        }
        
        it("用户应该能够发起解质押请求", async function () {
            // 设置质押环境
            const { stakePool, user1 } = await setupStake();
            
            // 发起解质押请求
            const unstakeAmount = ethers.parseEther("0.5");
            
            await expect(
                stakePool.connect(user1).unstake(0, unstakeAmount)
            ).to.emit(stakePool, "UnstakeRequested");
            
            // 验证用户质押减少
            const userInfo = await stakePool.userInfo(0, user1.address);
            expect(userInfo.stAmount).to.equal(STAKE_AMOUNT - unstakeAmount);
            
            // 验证解质押请求
            expect(await stakePool.getUserRequestCount(0, user1.address)).to.equal(1);
            
            const [amount, unlockBlock] = await stakePool.getUserRequest(0, user1.address, 0);
            expect(amount).to.equal(unstakeAmount);
            expect(unlockBlock).to.be.gt(await time.latestBlock());
        });
        
        it("解质押数量超过质押数量应该失败", async function () {
            // 设置质押环境
            const { stakePool, user1 } = await setupStake();
            
            // 尝试解质押超过质押数量
            const excessiveAmount = STAKE_AMOUNT + ethers.parseEther("1");
            
            await expect(
                stakePool.connect(user1).unstake(0, excessiveAmount)
            ).to.be.revertedWith("StakePool: Insufficient staked amount");
        });
        
        it("解质押零数量应该失败", async function () {
            // 设置质押环境
            const { stakePool, user1 } = await setupStake();
            
            // 尝试解质押零数量
            await expect(
                stakePool.connect(user1).unstake(0, 0)
            ).to.be.revertedWith("StakePool: Amount must be greater than 0");
        });
        
        it("用户应该能够提取已解锁的代币", async function () {
            // 设置质押环境
            const { stakePool, user1 } = await setupStake();
            
            // 发起解质押请求
            const unstakeAmount = ethers.parseEther("0.5");
            await stakePool.connect(user1).unstake(0, unstakeAmount);
            
            // 挖掘足够的区块使请求解锁
            await mine(UNSTAKE_LOCKED_BLOCKS + 1);
            
            // 记录用户ETH余额
            const balanceBefore = await ethers.provider.getBalance(user1.address);
            
            // 提取代币
            const tx = await stakePool.connect(user1).withdraw(0);
            const receipt = await tx.wait();
            const gasUsed = receipt.gasUsed * receipt.gasPrice;
            
            // 验证用户余额增加（减去gas费用）
            const balanceAfter = await ethers.provider.getBalance(user1.address);
            expect(balanceAfter).to.be.closeTo(
                balanceBefore + unstakeAmount - gasUsed,
                ethers.parseEther("0.001") // 允许小误差
            );
            
            // 验证请求被清除
            expect(await stakePool.getUserRequestCount(0, user1.address)).to.equal(0);
        });
        
        it("没有可提取代币时提取应该失败", async function () {
            // 设置质押环境
            const { stakePool, user1 } = await setupStake();
            
            // 尝试直接提取（没有解质押请求）
            await expect(
                stakePool.connect(user1).withdraw(0)
            ).to.be.revertedWith("StakePool: No withdrawable amount");
        });
        
        it("解质押功能被禁用时应该失败", async function () {
            // 设置质押环境
            const { stakePool, user1 } = await setupStake();
            
            // 禁用解质押功能
            await stakePool.setUnstakeEnabled(false);
            
            // 尝试解质押
            await expect(
                stakePool.connect(user1).unstake(0, ethers.parseEther("0.5"))
            ).to.be.revertedWith("StakePool: Unstake is disabled");
        });
    });
    
    // ============ 奖励系统测试 ============
    
    describe("奖励系统", function () {
        
        // 辅助函数：进行质押并挖掘区块
        async function setupStakeAndMine() {
            const fixtures = await loadFixture(deployStakePoolFixture);
            const { stakePool, user1 } = fixtures;
            
            // 用户质押
            await stakePool.connect(user1).stake(0, STAKE_AMOUNT, { value: STAKE_AMOUNT });
            
            // 挖掘一些区块产生奖励
            await mine(10);
            
            return fixtures;
        }
        
        it("应该正确计算待领取奖励", async function () {
            // 设置环境
            const { stakePool, user1 } = await setupStakeAndMine();
            
            // 计算预期奖励
            const pendingReward = await stakePool.pendingMetaNode(0, user1.address);
            
            // 由于只有一个池且用户质押了全部，应该获得所有奖励
            expect(pendingReward).to.be.gt(0);
        });
        
        it("用户应该能够领取奖励", async function () {
            // 设置环境
            const { stakePool, metaNodeToken, user1 } = await setupStakeAndMine();
            
            // 获取领取前的余额和待领取奖励
            const balanceBefore = await metaNodeToken.balanceOf(user1.address);
            const pendingBefore = await stakePool.pendingMetaNode(0, user1.address);
            
            // 领取奖励
            await expect(
                stakePool.connect(user1).claim(0)
            ).to.emit(stakePool, "Claim");
            
            // 验证余额增加（应该至少增加预期的数量）
            const balanceAfter = await metaNodeToken.balanceOf(user1.address);
            expect(balanceAfter).to.be.gte(balanceBefore + pendingBefore);
            
            // 验证待领取奖励清零
            const pendingAfter = await stakePool.pendingMetaNode(0, user1.address);
            expect(pendingAfter).to.equal(0);
        });
        
        it("没有奖励时领取应该失败", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 没有质押就尝试领取
            await expect(
                stakePool.connect(user1).claim(0)
            ).to.be.revertedWith("StakePool: No reward to claim");
        });
        
        it("领奖功能被禁用时应该失败", async function () {
            // 设置环境
            const { stakePool, user1 } = await setupStakeAndMine();
            
            // 禁用领奖功能
            await stakePool.setClaimEnabled(false);
            
            // 尝试领取奖励
            await expect(
                stakePool.connect(user1).claim(0)
            ).to.be.revertedWith("StakePool: Claim is disabled");
        });
        
        it("多个用户应该按比例分配奖励", async function () {
            // 加载测试环境
            const { stakePool, user1, user2 } = await loadFixture(deployStakePoolFixture);
            
            // user1质押1 ETH
            await stakePool.connect(user1).stake(0, STAKE_AMOUNT, { value: STAKE_AMOUNT });
            
            // user2质押2 ETH
            const user2StakeAmount = ethers.parseEther("2");
            await stakePool.connect(user2).stake(0, user2StakeAmount, { value: user2StakeAmount });
            
            // 挖掘区块产生奖励
            await mine(10);
            
            // 获取待领取奖励
            const user1Pending = await stakePool.pendingMetaNode(0, user1.address);
            const user2Pending = await stakePool.pendingMetaNode(0, user2.address);
            
            // user2的奖励应该大约是user1的2倍（考虑时间差）
            expect(user2Pending).to.be.gt(user1Pending);
        });
    });
    
    // ============ 紧急功能测试 ============
    
    describe("紧急功能", function () {
        
        it("用户应该能够紧急提取质押的代币", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 用户先质押
            await stakePool.connect(user1).stake(0, STAKE_AMOUNT, { value: STAKE_AMOUNT });
            
            // 记录用户ETH余额
            const balanceBefore = await ethers.provider.getBalance(user1.address);
            
            // 紧急提取
            const tx = await stakePool.connect(user1).emergencyWithdraw(0);
            const receipt = await tx.wait();
            const gasUsed = receipt.gasUsed * receipt.gasPrice;
            
            // 验证用户余额恢复（减去gas费用）
            const balanceAfter = await ethers.provider.getBalance(user1.address);
            expect(balanceAfter).to.be.closeTo(
                balanceBefore + STAKE_AMOUNT - gasUsed,
                ethers.parseEther("0.001")
            );
            
            // 验证用户信息被重置
            const userInfo = await stakePool.userInfo(0, user1.address);
            expect(userInfo.stAmount).to.equal(0);
            expect(userInfo.pendingMetaNode).to.equal(0);
            expect(await stakePool.getUserRequestCount(0, user1.address)).to.equal(0);
        });
        
        it("拥有者应该能够紧急提取合约中的代币", async function () {
            // 加载测试环境
            const { stakePool, metaNodeToken, owner } = await loadFixture(deployStakePoolFixture);
            
            // 记录拥有者余额
            const balanceBefore = await metaNodeToken.balanceOf(owner.address);
            
            // 紧急提取一部分MetaNode代币
            const withdrawAmount = ethers.parseEther("1000");
            await stakePool.emergencyTokenWithdraw(
                await metaNodeToken.getAddress(),
                withdrawAmount,
                owner.address
            );
            
            // 验证余额增加
            const balanceAfter = await metaNodeToken.balanceOf(owner.address);
            expect(balanceAfter).to.equal(balanceBefore + withdrawAmount);
        });
        
        it("拥有者应该能够紧急提取ETH", async function () {
            // 加载测试环境
            const { stakePool, user1, owner } = await loadFixture(deployStakePoolFixture);
            
            // 用户质押一些ETH到合约
            await stakePool.connect(user1).stake(0, STAKE_AMOUNT, { value: STAKE_AMOUNT });
            
            // 记录拥有者ETH余额
            const balanceBefore = await ethers.provider.getBalance(owner.address);
            
            // 紧急提取部分ETH
            const withdrawAmount = ethers.parseEther("0.5");
            const tx = await stakePool.emergencyTokenWithdraw(
                ethers.ZeroAddress,
                withdrawAmount,
                owner.address
            );
            const receipt = await tx.wait();
            const gasUsed = receipt.gasUsed * receipt.gasPrice;
            
            // 验证余额变化
            const balanceAfter = await ethers.provider.getBalance(owner.address);
            expect(balanceAfter).to.be.closeTo(
                balanceBefore + withdrawAmount - gasUsed,
                ethers.parseEther("0.001")
            );
        });
        
        it("非拥有者不应该能够紧急提取", async function () {
            // 加载测试环境
            const { stakePool, metaNodeToken, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 非拥有者尝试紧急提取
            await expect(
                stakePool.connect(user1).emergencyTokenWithdraw(
                    await metaNodeToken.getAddress(),
                    ethers.parseEther("1000"),
                    user1.address
                )
            ).to.be.revertedWithCustomError(stakePool, "OwnableUnauthorizedAccount")
             .withArgs(user1.address);
        });
    });
    
    // ============ 暂停功能测试 ============
    
    describe("暂停功能", function () {
        
        it("拥有者应该能够暂停和恢复合约", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 暂停合约
            await stakePool.pause();
            
            // 暂停后质押应该失败
            await expect(
                stakePool.connect(user1).stake(0, STAKE_AMOUNT, { value: STAKE_AMOUNT })
            ).to.be.revertedWithCustomError(stakePool, "EnforcedPause");
            
            // 恢复合约
            await stakePool.unpause();
            
            // 恢复后质押应该成功
            await expect(
                stakePool.connect(user1).stake(0, STAKE_AMOUNT, { value: STAKE_AMOUNT })
            ).to.not.be.reverted;
        });
        
        it("非拥有者不应该能够暂停合约", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 非拥有者尝试暂停
            await expect(
                stakePool.connect(user1).pause()
            ).to.be.revertedWithCustomError(stakePool, "OwnableUnauthorizedAccount")
             .withArgs(user1.address);
        });
    });
    
    // ============ 视图函数测试 ============
    
    describe("视图函数", function () {
        
        it("应该正确返回可提取金额", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 用户质押
            await stakePool.connect(user1).stake(0, STAKE_AMOUNT, { value: STAKE_AMOUNT });
            
            // 发起解质押请求
            const unstakeAmount = ethers.parseEther("0.5");
            await stakePool.connect(user1).unstake(0, unstakeAmount);
            
            // 挖掘区块但还未解锁
            await mine(UNSTAKE_LOCKED_BLOCKS - 1);
            expect(await stakePool.getWithdrawableAmount(0, user1.address)).to.equal(0);
            
            // 挖掘足够的区块使其解锁
            await mine(2);
            expect(await stakePool.getWithdrawableAmount(0, user1.address)).to.equal(unstakeAmount);
        });
        
        it("应该正确返回用户请求信息", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 用户质押
            await stakePool.connect(user1).stake(0, STAKE_AMOUNT, { value: STAKE_AMOUNT });
            
            // 发起多个解质押请求
            const amount1 = ethers.parseEther("0.3");
            const amount2 = ethers.parseEther("0.2");
            
            await stakePool.connect(user1).unstake(0, amount1);
            await stakePool.connect(user1).unstake(0, amount2);
            
            // 验证请求数量
            expect(await stakePool.getUserRequestCount(0, user1.address)).to.equal(2);
            
            // 验证请求信息
            const [reqAmount1] = await stakePool.getUserRequest(0, user1.address, 0);
            const [reqAmount2] = await stakePool.getUserRequest(0, user1.address, 1);
            
            expect(reqAmount1).to.equal(amount1);
            expect(reqAmount2).to.equal(amount2);
        });
    });
    
    // ============ 边界条件和复杂场景测试 ============
    
    describe("边界条件和复杂场景", function () {
        
        it("应该正确处理大量用户和复杂交互", async function () {
            // 加载测试环境
            const { stakePool, user1, user2, user3 } = await loadFixture(deployStakePoolFixture);
            
            // 多个用户质押不同金额
            await stakePool.connect(user1).stake(0, ethers.parseEther("1"), { value: ethers.parseEther("1") });
            await stakePool.connect(user2).stake(0, ethers.parseEther("2"), { value: ethers.parseEther("2") });
            await stakePool.connect(user3).stake(0, ethers.parseEther("3"), { value: ethers.parseEther("3") });
            
            // 挖掘区块产生奖励
            await mine(20);
            
            // 部分用户解质押
            await stakePool.connect(user1).unstake(0, ethers.parseEther("0.5"));
            await stakePool.connect(user2).unstake(0, ethers.parseEther("1"));
            
            // 继续挖掘
            await mine(10);
            
            // 用户领取奖励
            await stakePool.connect(user1).claim(0);
            await stakePool.connect(user2).claim(0);
            await stakePool.connect(user3).claim(0);
            
            // 验证所有操作都成功执行
            expect(await stakePool.getUserRequestCount(0, user1.address)).to.equal(1);
            expect(await stakePool.getUserRequestCount(0, user2.address)).to.equal(1);
            expect(await stakePool.getUserRequestCount(0, user3.address)).to.equal(0);
        });
        
        it("应该正确处理零质押池", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 在没有质押的情况下挖掘区块
            await mine(10);
            
            // 计算奖励应该为0
            expect(await stakePool.pendingMetaNode(0, user1.address)).to.equal(0);
            
            // 现在用户质押
            await stakePool.connect(user1).stake(0, STAKE_AMOUNT, { value: STAKE_AMOUNT });
            
            // 再挖掘区块
            await mine(5);
            
            // 现在应该有奖励
            expect(await stakePool.pendingMetaNode(0, user1.address)).to.be.gt(0);
        });
        
        it("应该在合约接收ETH时正常工作", async function () {
            // 加载测试环境
            const { stakePool, user1 } = await loadFixture(deployStakePoolFixture);
            
            // 直接向合约发送ETH（通过receive函数）
            await user1.sendTransaction({
                to: await stakePool.getAddress(),
                value: ethers.parseEther("0.1")
            });
            
            // 合约应该能够接收ETH
            expect(await ethers.provider.getBalance(await stakePool.getAddress())).to.be.gt(0);
        });
    });
}); 