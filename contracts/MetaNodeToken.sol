// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// 导入OpenZeppelin的ERC20合约
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MetaNodeToken
 * @dev MetaNode奖励代币合约，用于质押奖励分发
 * @notice 这是一个标准的ERC20代币，具有铸造功能，只有合约拥有者可以铸造新代币
 */
contract MetaNodeToken is ERC20, Ownable {
    
    // ============ 常量定义 ============
    
    // 代币总供应量上限 (1,000,000,000 代币，18位小数)
    uint256 public constant MAX_SUPPLY = 1_000_000_000 * 10**18;
    
    // ============ 事件定义 ============
    
    /**
     * @dev 铸造代币事件
     * @param to 接收地址
     * @param amount 铸造数量
     */
    event Mint(address indexed to, uint256 amount);
    
    /**
     * @dev 销毁代币事件
     * @param from 销毁地址
     * @param amount 销毁数量
     */
    event Burn(address indexed from, uint256 amount);

    // ============ 构造函数 ============
    
    /**
     * @dev 构造函数，初始化代币基本信息
     * @param _initialOwner 初始拥有者地址
     */
    constructor(address _initialOwner) 
        ERC20("MetaNode Token", "META") 
        Ownable(_initialOwner)
    {
        // 检查拥有者地址有效性
        require(_initialOwner != address(0), "MetaNodeToken: Invalid owner address");
        
        // 给拥有者铸造初始供应量 (10,000,000 代币作为初始流动性)
        uint256 initialSupply = 10_000_000 * 10**18;
        _mint(_initialOwner, initialSupply);
        
        // 发出铸造事件
        emit Mint(_initialOwner, initialSupply);
    }

    // ============ 管理员函数 ============
    
    /**
     * @dev 铸造新代币 (只有拥有者可以调用)
     * @param to 接收代币的地址
     * @param amount 铸造的代币数量
     */
    function mint(address to, uint256 amount) external onlyOwner {
        // 检查接收地址有效性
        require(to != address(0), "MetaNodeToken: Cannot mint to zero address");
        
        // 检查铸造数量有效性
        require(amount > 0, "MetaNodeToken: Amount must be greater than 0");
        
        // 检查是否超过最大供应量
        require(
            totalSupply() + amount <= MAX_SUPPLY,
            "MetaNodeToken: Exceeds maximum supply"
        );
        
        // 铸造代币
        _mint(to, amount);
        
        // 发出铸造事件
        emit Mint(to, amount);
    }
    
    /**
     * @dev 批量铸造代币 (只有拥有者可以调用)
     * @param recipients 接收地址数组
     * @param amounts 对应的铸造数量数组
     */
    function batchMint(
        address[] calldata recipients, 
        uint256[] calldata amounts
    ) external onlyOwner {
        // 检查数组长度一致
        require(
            recipients.length == amounts.length,
            "MetaNodeToken: Arrays length mismatch"
        );
        
        // 检查数组不为空
        require(recipients.length > 0, "MetaNodeToken: Empty arrays");
        
        // 计算总铸造量
        uint256 totalMintAmount = 0;
        for (uint256 i = 0; i < amounts.length; i++) {
            require(amounts[i] > 0, "MetaNodeToken: Amount must be greater than 0");
            totalMintAmount += amounts[i];
        }
        
        // 检查是否超过最大供应量
        require(
            totalSupply() + totalMintAmount <= MAX_SUPPLY,
            "MetaNodeToken: Exceeds maximum supply"
        );
        
        // 批量铸造
        for (uint256 i = 0; i < recipients.length; i++) {
            require(
                recipients[i] != address(0),
                "MetaNodeToken: Cannot mint to zero address"
            );
            
            _mint(recipients[i], amounts[i]);
            emit Mint(recipients[i], amounts[i]);
        }
    }
    
    /**
     * @dev 销毁代币 (只有拥有者可以调用)
     * @param amount 销毁的代币数量
     */
    function burn(uint256 amount) external onlyOwner {
        // 检查销毁数量有效性
        require(amount > 0, "MetaNodeToken: Amount must be greater than 0");
        
        // 检查拥有者余额是否足够
        require(
            balanceOf(msg.sender) >= amount,
            "MetaNodeToken: Insufficient balance to burn"
        );
        
        // 销毁代币
        _burn(msg.sender, amount);
        
        // 发出销毁事件
        emit Burn(msg.sender, amount);
    }
    
    /**
     * @dev 从指定地址销毁代币 (只有拥有者可以调用)
     * @param from 被销毁代币的地址
     * @param amount 销毁的代币数量
     */
    function burnFrom(address from, uint256 amount) external onlyOwner {
        // 检查地址有效性
        require(from != address(0), "MetaNodeToken: Cannot burn from zero address");
        
        // 检查销毁数量有效性
        require(amount > 0, "MetaNodeToken: Amount must be greater than 0");
        
        // 检查余额是否足够
        require(
            balanceOf(from) >= amount,
            "MetaNodeToken: Insufficient balance to burn"
        );
        
        // 销毁代币
        _burn(from, amount);
        
        // 发出销毁事件
        emit Burn(from, amount);
    }

    // ============ 视图函数 ============
    
    /**
     * @dev 获取代币的最大供应量
     * @return 最大供应量
     */
    function maxSupply() external pure returns (uint256) {
        return MAX_SUPPLY;
    }
    
    /**
     * @dev 获取剩余可铸造的代币数量
     * @return 剩余可铸造数量
     */
    function remainingMintable() external view returns (uint256) {
        return MAX_SUPPLY - totalSupply();
    }
    
    /**
     * @dev 检查是否还可以铸造指定数量的代币
     * @param amount 要检查的数量
     * @return 是否可以铸造
     */
    function canMint(uint256 amount) external view returns (bool) {
        return totalSupply() + amount <= MAX_SUPPLY;
    }

    // ============ 重写函数 ============
    
    /**
     * @dev 重写转账函数，添加额外的检查
     * @param from 发送方地址
     * @param to 接收方地址
     * @param amount 转账数量
     */
    function _update(address from, address to, uint256 amount) internal override {
        // 检查接收方地址不为零地址 (铸造时from为零地址是允许的)
        if (to != address(0)) {
            require(to != address(this), "MetaNodeToken: Cannot transfer to contract itself");
        }
        
        // 调用父合约的转账函数
        super._update(from, to, amount);
    }
} 