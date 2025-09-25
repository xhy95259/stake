// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// 导入OpenZeppelin的相关合约
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";

/**
 * @title StakePool
 * @dev 质押池合约，支持多种代币的质押和MetaNode代币奖励分发
 * @notice 该合约支持多个质押池，每个池可以独立配置质押代币、奖励计算等
 */
contract StakePool is
    Initializable,
    OwnableUpgradeable,
    PausableUpgradeable,
    ReentrancyGuardUpgradeable
{
    // 使用SafeERC20库来安全处理ERC20代币转账
    using SafeERC20 for IERC20;

    // ============ 常量定义 ============

    // 每个区块的MetaNode奖励数量 (18位小数)
    uint256 public constant META_NODE_PER_BLOCK = 1e18;
    
    // 最大质押池数量限制
    uint256 public constant MAX_POOL_COUNT = 100;

    // ============ 结构体定义 ============

    /**
     * @dev 质押池信息结构体
     * @param stTokenAddress 质押代币的地址 (address(0)表示使用原生代币ETH)
     * @param poolWeight 质押池的权重，影响奖励分配
     * @param lastRewardBlock 最后一次计算奖励的区块号
     * @param accMetaNodePerST 每个质押代币累积的MetaNode数量 (精度为1e12)
     * @param stTokenAmount 池中的总质押代币量
     * @param minDepositAmount 最小质押金额
     * @param unstakeLockedBlocks 解除质押的锁定区块数
     * @param isActive 池是否激活状态
     */
    struct PoolInfo {
        address stTokenAddress;         // 质押代币地址
        uint256 poolWeight;            // 池权重
        uint256 lastRewardBlock;       // 最后奖励区块
        uint256 accMetaNodePerST;      // 累积每ST的MetaNode
        uint256 stTokenAmount;         // 总质押量
        uint256 minDepositAmount;      // 最小质押量
        uint256 unstakeLockedBlocks;   // 解质押锁定区块数
        bool isActive;                 // 是否激活
    }

    /**
     * @dev 解质押请求结构体
     * @param amount 解质押的代币数量
     * @param unlockBlock 可以提取的区块号
     */
    struct UnstakeRequest {
        uint256 amount;        // 解质押数量
        uint256 unlockBlock;   // 解锁区块号
    }

    /**
     * @dev 用户信息结构体
     * @param stAmount 用户质押的代币数量
     * @param finishedMetaNode 已分配的MetaNode数量
     * @param pendingMetaNode 待领取的MetaNode数量
     * @param requests 解质押请求列表
     */
    struct UserInfo {
        uint256 stAmount;              // 质押数量
        uint256 finishedMetaNode;      // 已完成的MetaNode
        uint256 pendingMetaNode;       // 待领取的MetaNode
        UnstakeRequest[] requests;     // 解质押请求数组
    }

    // ============ 状态变量 ============

    // MetaNode奖励代币合约地址
    IERC20 public metaNodeToken;

    // 质押池信息数组
    PoolInfo[] public poolInfo;

    // 总权重，用于计算奖励分配
    uint256 public totalPoolWeight;

    // 用户信息映射: poolId => userAddress => UserInfo
    mapping(uint256 => mapping(address => UserInfo)) public userInfo;

    // 质押操作是否暂停
    bool public stakeEnabled;

    // 解质押操作是否暂停
    bool public unstakeEnabled;

    // 领奖操作是否暂停
    bool public claimEnabled;

    // ============ 事件定义 ============

    /**
     * @dev 质押事件
     * @param user 质押用户地址
     * @param pid 池ID
     * @param amount 质押数量
     */
    event Stake(address indexed user, uint256 indexed pid, uint256 amount);

    /**
     * @dev 解质押请求事件
     * @param user 用户地址
     * @param pid 池ID
     * @param amount 解质押数量
     * @param unlockBlock 解锁区块号
     */
    event UnstakeRequested(
        address indexed user,
        uint256 indexed pid,
        uint256 amount,
        uint256 unlockBlock
    );

    /**
     * @dev 提取解质押代币事件
     * @param user 用户地址
     * @param pid 池ID
     * @param amount 提取数量
     */
    event Withdraw(address indexed user, uint256 indexed pid, uint256 amount);

    /**
     * @dev 领取奖励事件
     * @param user 用户地址
     * @param pid 池ID
     * @param amount 奖励数量
     */
    event Claim(address indexed user, uint256 indexed pid, uint256 amount);

    /**
     * @dev 添加新池事件
     * @param pid 池ID
     * @param stTokenAddress 质押代币地址
     * @param poolWeight 池权重
     * @param minDepositAmount 最小质押量
     * @param unstakeLockedBlocks 解质押锁定区块数
     */
    event PoolAdded(
        uint256 indexed pid,
        address indexed stTokenAddress,
        uint256 poolWeight,
        uint256 minDepositAmount,
        uint256 unstakeLockedBlocks
    );

    /**
     * @dev 更新池事件
     * @param pid 池ID
     * @param poolWeight 新的池权重
     * @param minDepositAmount 新的最小质押量
     * @param unstakeLockedBlocks 新的解质押锁定区块数
     */
    event PoolUpdated(
        uint256 indexed pid,
        uint256 poolWeight,
        uint256 minDepositAmount,
        uint256 unstakeLockedBlocks
    );

    /**
     * @dev 紧急提取事件
     * @param user 用户地址
     * @param pid 池ID
     * @param amount 提取数量
     */
    event EmergencyWithdraw(
        address indexed user,
        uint256 indexed pid,
        uint256 amount
    );

    // ============ 修饰符 ============

    /**
     * @dev 检查池ID是否有效
     * @param _pid 池ID
     */
    modifier validPool(uint256 _pid) {
        require(_pid < poolInfo.length, "StakePool: Invalid pool ID");
        require(poolInfo[_pid].isActive, "StakePool: Pool is not active");
        _;
    }

    /**
     * @dev 检查质押功能是否启用
     */
    modifier whenStakeEnabled() {
        require(stakeEnabled, "StakePool: Stake is disabled");
        _;
    }

    /**
     * @dev 检查解质押功能是否启用
     */
    modifier whenUnstakeEnabled() {
        require(unstakeEnabled, "StakePool: Unstake is disabled");
        _;
    }

    /**
     * @dev 检查领奖功能是否启用
     */
    modifier whenClaimEnabled() {
        require(claimEnabled, "StakePool: Claim is disabled");
        _;
    }

    // ============ 构造函数和初始化 ============



    /**
     * @dev 初始化合约
     * @param _metaNodeToken MetaNode奖励代币合约地址
     * @param _owner 合约拥有者地址
     */
    function initialize(
        address _metaNodeToken,
        address _owner
    ) public initializer {
        // 检查参数有效性
        require(_metaNodeToken != address(0), "StakePool: Invalid MetaNode token address");
        require(_owner != address(0), "StakePool: Invalid owner address");

        // 初始化父合约
        __Ownable_init(_owner);
        __Pausable_init();
        __ReentrancyGuard_init();

        // 设置MetaNode代币合约地址
        metaNodeToken = IERC20(_metaNodeToken);

        // 默认启用所有功能
        stakeEnabled = true;
        unstakeEnabled = true;
        claimEnabled = true;
    }

    // ============ 视图函数 ============

    /**
     * @dev 获取质押池数量
     * @return 质押池总数量
     */
    function poolLength() external view returns (uint256) {
        return poolInfo.length;
    }

    /**
     * @dev 计算用户在指定池中的待领取奖励
     * @param _pid 池ID
     * @param _user 用户地址
     * @return 待领取的MetaNode奖励数量
     */
    function pendingMetaNode(uint256 _pid, address _user)
        external
        view
        validPool(_pid)
        returns (uint256)
    {
        PoolInfo storage pool = poolInfo[_pid];
        UserInfo storage user = userInfo[_pid][_user];

        // 计算累积的每ST奖励
        uint256 accMetaNodePerST = pool.accMetaNodePerST;
        
        if (block.number > pool.lastRewardBlock && pool.stTokenAmount > 0) {
            // 计算新增的奖励
            uint256 multiplier = block.number - pool.lastRewardBlock;
            uint256 metaNodeReward = (multiplier * META_NODE_PER_BLOCK * pool.poolWeight) / totalPoolWeight;
            accMetaNodePerST += (metaNodeReward * 1e12) / pool.stTokenAmount;
        }

        // 计算用户待领取奖励
        uint256 pending = (user.stAmount * accMetaNodePerST) / 1e12 - user.finishedMetaNode;
        return pending + user.pendingMetaNode;
    }

    /**
     * @dev 获取用户的解质押请求数量
     * @param _pid 池ID
     * @param _user 用户地址
     * @return 解质押请求的数量
     */
    function getUserRequestCount(uint256 _pid, address _user)
        external
        view
        validPool(_pid)
        returns (uint256)
    {
        return userInfo[_pid][_user].requests.length;
    }

    /**
     * @dev 获取用户的指定解质押请求信息
     * @param _pid 池ID
     * @param _user 用户地址
     * @param _index 请求索引
     * @return amount 解质押数量
     * @return unlockBlock 解锁区块号
     */
    function getUserRequest(uint256 _pid, address _user, uint256 _index)
        external
        view
        validPool(_pid)
        returns (uint256 amount, uint256 unlockBlock)
    {
        UnstakeRequest storage request = userInfo[_pid][_user].requests[_index];
        return (request.amount, request.unlockBlock);
    }

    /**
     * @dev 获取用户所有可提取的解质押数量
     * @param _pid 池ID
     * @param _user 用户地址
     * @return 可提取的总数量
     */
    function getWithdrawableAmount(uint256 _pid, address _user)
        external
        view
        validPool(_pid)
        returns (uint256)
    {
        UserInfo storage user = userInfo[_pid][_user];
        uint256 withdrawable = 0;

        // 遍历所有解质押请求，计算可提取数量
        for (uint256 i = 0; i < user.requests.length; i++) {
            if (block.number >= user.requests[i].unlockBlock) {
                withdrawable += user.requests[i].amount;
            }
        }

        return withdrawable;
    }

    // ============ 管理员函数 ============

    /**
     * @dev 添加新的质押池
     * @param _stTokenAddress 质押代币地址 (address(0)表示ETH)
     * @param _poolWeight 池权重
     * @param _minDepositAmount 最小质押金额
     * @param _unstakeLockedBlocks 解质押锁定区块数
     * @param _withUpdate 是否更新所有池的奖励
     */
    function addPool(
        address _stTokenAddress,
        uint256 _poolWeight,
        uint256 _minDepositAmount,
        uint256 _unstakeLockedBlocks,
        bool _withUpdate
    ) external onlyOwner {
        // 检查池数量限制
        require(poolInfo.length < MAX_POOL_COUNT, "StakePool: Pool count exceeds limit");
        
        // 检查参数有效性
        require(_poolWeight > 0, "StakePool: Pool weight must be greater than 0");
        require(_unstakeLockedBlocks > 0, "StakePool: Unstake locked blocks must be greater than 0");

        // 如果需要，更新所有池的奖励
        if (_withUpdate) {
            massUpdatePools();
        }

        // 添加新池
        poolInfo.push(
            PoolInfo({
                stTokenAddress: _stTokenAddress,
                poolWeight: _poolWeight,
                lastRewardBlock: block.number,
                accMetaNodePerST: 0,
                stTokenAmount: 0,
                minDepositAmount: _minDepositAmount,
                unstakeLockedBlocks: _unstakeLockedBlocks,
                isActive: true
            })
        );

        // 更新总权重
        totalPoolWeight += _poolWeight;

        // 发出事件
        emit PoolAdded(
            poolInfo.length - 1,
            _stTokenAddress,
            _poolWeight,
            _minDepositAmount,
            _unstakeLockedBlocks
        );
    }

    /**
     * @dev 更新质押池配置
     * @param _pid 池ID
     * @param _poolWeight 新的池权重
     * @param _minDepositAmount 新的最小质押金额
     * @param _unstakeLockedBlocks 新的解质押锁定区块数
     * @param _withUpdate 是否更新所有池的奖励
     */
    function updatePool(
        uint256 _pid,
        uint256 _poolWeight,
        uint256 _minDepositAmount,
        uint256 _unstakeLockedBlocks,
        bool _withUpdate
    ) external onlyOwner validPool(_pid) {
        // 检查参数有效性
        require(_poolWeight > 0, "StakePool: Pool weight must be greater than 0");
        require(_unstakeLockedBlocks > 0, "StakePool: Unstake locked blocks must be greater than 0");

        // 如果需要，更新所有池的奖励
        if (_withUpdate) {
            massUpdatePools();
        }

        // 更新总权重
        totalPoolWeight = totalPoolWeight - poolInfo[_pid].poolWeight + _poolWeight;

        // 更新池配置
        poolInfo[_pid].poolWeight = _poolWeight;
        poolInfo[_pid].minDepositAmount = _minDepositAmount;
        poolInfo[_pid].unstakeLockedBlocks = _unstakeLockedBlocks;

        // 发出事件
        emit PoolUpdated(_pid, _poolWeight, _minDepositAmount, _unstakeLockedBlocks);
    }

    /**
     * @dev 设置池的激活状态
     * @param _pid 池ID
     * @param _isActive 是否激活
     */
    function setPoolActive(uint256 _pid, bool _isActive) external onlyOwner {
        require(_pid < poolInfo.length, "StakePool: Invalid pool ID");
        poolInfo[_pid].isActive = _isActive;
    }

    /**
     * @dev 设置质押功能启用状态
     * @param _enabled 是否启用
     */
    function setStakeEnabled(bool _enabled) external onlyOwner {
        stakeEnabled = _enabled;
    }

    /**
     * @dev 设置解质押功能启用状态
     * @param _enabled 是否启用
     */
    function setUnstakeEnabled(bool _enabled) external onlyOwner {
        unstakeEnabled = _enabled;
    }

    /**
     * @dev 设置领奖功能启用状态
     * @param _enabled 是否启用
     */
    function setClaimEnabled(bool _enabled) external onlyOwner {
        claimEnabled = _enabled;
    }

    /**
     * @dev 暂停合约
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @dev 恢复合约
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @dev 紧急提取合约中的代币
     * @param _token 代币地址 (address(0)表示ETH)
     * @param _amount 提取数量
     * @param _to 接收地址
     */
    function emergencyTokenWithdraw(
        address _token,
        uint256 _amount,
        address _to
    ) external onlyOwner {
        require(_to != address(0), "StakePool: Invalid recipient address");

        if (_token == address(0)) {
            // 提取ETH
            require(address(this).balance >= _amount, "StakePool: Insufficient ETH balance");
            payable(_to).transfer(_amount);
        } else {
            // 提取ERC20代币
            IERC20(_token).safeTransfer(_to, _amount);
        }
    }

    // ============ 内部函数 ============

    /**
     * @dev 更新指定池的奖励信息
     * @param _pid 池ID
     */
    function updatePool(uint256 _pid) internal {
        PoolInfo storage pool = poolInfo[_pid];

        // 如果当前区块号小于等于最后奖励区块号，不需要更新
        if (block.number <= pool.lastRewardBlock) {
            return;
        }

        // 如果池中没有质押代币，只更新最后奖励区块号
        if (pool.stTokenAmount == 0) {
            pool.lastRewardBlock = block.number;
            return;
        }

        // 计算新增的奖励
        uint256 multiplier = block.number - pool.lastRewardBlock;
        uint256 metaNodeReward = (multiplier * META_NODE_PER_BLOCK * pool.poolWeight) / totalPoolWeight;

        // 更新累积每ST奖励
        pool.accMetaNodePerST += (metaNodeReward * 1e12) / pool.stTokenAmount;
        pool.lastRewardBlock = block.number;
    }

    /**
     * @dev 更新所有激活池的奖励信息
     */
    function massUpdatePools() internal {
        uint256 length = poolInfo.length;
        for (uint256 pid = 0; pid < length; ++pid) {
            if (poolInfo[pid].isActive) {
                updatePool(pid);
            }
        }
    }

    // ============ 用户交互函数 ============

    /**
     * @dev 用户质押代币
     * @param _pid 池ID
     * @param _amount 质押数量
     */
    function stake(uint256 _pid, uint256 _amount)
        external
        payable
        validPool(_pid)
        whenNotPaused
        whenStakeEnabled
        nonReentrant
    {
        PoolInfo storage pool = poolInfo[_pid];
        UserInfo storage user = userInfo[_pid][msg.sender];

        // 检查最小质押金额
        require(_amount >= pool.minDepositAmount, "StakePool: Amount below minimum deposit");

        // 更新池奖励
        updatePool(_pid);

        // 如果用户已有质押，先领取待发放的奖励
        if (user.stAmount > 0) {
            uint256 pending = (user.stAmount * pool.accMetaNodePerST) / 1e12 - user.finishedMetaNode;
            if (pending > 0) {
                user.pendingMetaNode += pending;
            }
        }

        // 转移质押代币
        if (pool.stTokenAddress == address(0)) {
            // 质押ETH
            require(msg.value == _amount, "StakePool: ETH amount mismatch");
        } else {
            // 质押ERC20代币
            require(msg.value == 0, "StakePool: Should not send ETH");
            IERC20(pool.stTokenAddress).safeTransferFrom(
                msg.sender,
                address(this),
                _amount
            );
        }

        // 更新用户和池信息
        user.stAmount += _amount;
        pool.stTokenAmount += _amount;
        user.finishedMetaNode = (user.stAmount * pool.accMetaNodePerST) / 1e12;

        // 发出事件
        emit Stake(msg.sender, _pid, _amount);
    }

    /**
     * @dev 用户发起解质押请求
     * @param _pid 池ID
     * @param _amount 解质押数量
     */
    function unstake(uint256 _pid, uint256 _amount)
        external
        validPool(_pid)
        whenNotPaused
        whenUnstakeEnabled
        nonReentrant
    {
        PoolInfo storage pool = poolInfo[_pid];
        UserInfo storage user = userInfo[_pid][msg.sender];

        // 检查用户质押数量是否足够
        require(user.stAmount >= _amount, "StakePool: Insufficient staked amount");
        require(_amount > 0, "StakePool: Amount must be greater than 0");

        // 更新池奖励
        updatePool(_pid);

        // 计算待发放的奖励
        uint256 pending = (user.stAmount * pool.accMetaNodePerST) / 1e12 - user.finishedMetaNode;
        if (pending > 0) {
            user.pendingMetaNode += pending;
        }

        // 更新用户和池信息
        user.stAmount -= _amount;
        pool.stTokenAmount -= _amount;
        user.finishedMetaNode = (user.stAmount * pool.accMetaNodePerST) / 1e12;

        // 创建解质押请求
        uint256 unlockBlock = block.number + pool.unstakeLockedBlocks;
        user.requests.push(UnstakeRequest({
            amount: _amount,
            unlockBlock: unlockBlock
        }));

        // 发出事件
        emit UnstakeRequested(msg.sender, _pid, _amount, unlockBlock);
    }

    /**
     * @dev 用户提取已解锁的质押代币
     * @param _pid 池ID
     */
    function withdraw(uint256 _pid)
        external
        validPool(_pid)
        whenNotPaused
        nonReentrant
    {
        PoolInfo storage pool = poolInfo[_pid];
        UserInfo storage user = userInfo[_pid][msg.sender];

        uint256 totalWithdrawable = 0;
        uint256 requestCount = user.requests.length;

        // 从后往前遍历，移除已解锁的请求
        for (int256 i = int256(requestCount) - 1; i >= 0; i--) {
            uint256 index = uint256(i);
            if (block.number >= user.requests[index].unlockBlock) {
                totalWithdrawable += user.requests[index].amount;
                
                // 移除该请求（将最后一个元素移到当前位置）
                user.requests[index] = user.requests[requestCount - 1];
                user.requests.pop();
                requestCount--;
            }
        }

        // 检查是否有可提取的代币
        require(totalWithdrawable > 0, "StakePool: No withdrawable amount");

        // 转移代币给用户
        if (pool.stTokenAddress == address(0)) {
            // 提取ETH
            payable(msg.sender).transfer(totalWithdrawable);
        } else {
            // 提取ERC20代币
            IERC20(pool.stTokenAddress).safeTransfer(msg.sender, totalWithdrawable);
        }

        // 发出事件
        emit Withdraw(msg.sender, _pid, totalWithdrawable);
    }

    /**
     * @dev 用户领取MetaNode奖励
     * @param _pid 池ID
     */
    function claim(uint256 _pid)
        external
        validPool(_pid)
        whenNotPaused
        whenClaimEnabled
        nonReentrant
    {
        PoolInfo storage pool = poolInfo[_pid];
        UserInfo storage user = userInfo[_pid][msg.sender];

        // 更新池奖励
        updatePool(_pid);

        // 计算总的待领取奖励
        uint256 pending = (user.stAmount * pool.accMetaNodePerST) / 1e12 - user.finishedMetaNode;
        uint256 totalReward = pending + user.pendingMetaNode;

        // 检查是否有可领取的奖励
        require(totalReward > 0, "StakePool: No reward to claim");

        // 更新用户信息
        user.finishedMetaNode = (user.stAmount * pool.accMetaNodePerST) / 1e12;
        user.pendingMetaNode = 0;

        // 转移MetaNode奖励给用户
        metaNodeToken.safeTransfer(msg.sender, totalReward);

        // 发出事件
        emit Claim(msg.sender, _pid, totalReward);
    }

    /**
     * @dev 紧急提取用户质押的代币（不考虑锁定期，不获得奖励）
     * @param _pid 池ID
     */
    function emergencyWithdraw(uint256 _pid)
        external
        validPool(_pid)
        nonReentrant
    {
        PoolInfo storage pool = poolInfo[_pid];
        UserInfo storage user = userInfo[_pid][msg.sender];

        uint256 amount = user.stAmount;
        require(amount > 0, "StakePool: No staked amount");

        // 重置用户信息
        user.stAmount = 0;
        user.finishedMetaNode = 0;
        user.pendingMetaNode = 0;
        delete user.requests;

        // 更新池总质押量
        pool.stTokenAmount -= amount;

        // 转移代币给用户
        if (pool.stTokenAddress == address(0)) {
            // 提取ETH
            payable(msg.sender).transfer(amount);
        } else {
            // 提取ERC20代币
            IERC20(pool.stTokenAddress).safeTransfer(msg.sender, amount);
        }

        // 发出事件
        emit EmergencyWithdraw(msg.sender, _pid, amount);
    }

    // ============ 接收ETH函数 ============

    /**
     * @dev 接收ETH的回调函数
     */
    receive() external payable {
        // 允许接收ETH
    }

    /**
     * @dev 回退函数
     */
    fallback() external payable {
        // 允许接收ETH
    }
} 