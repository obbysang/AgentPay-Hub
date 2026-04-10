#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, Symbol, token};

#[contracttype]
#[derive(Clone)]
pub struct Escrow {
    pub from: Address,
    pub amount: i128,
    pub created_at: u64,
    pub released: bool,
}

#[contract]
pub struct AgentEscrow;

#[contractimpl]
impl AgentEscrow {
    // Deposit funds into escrow for an agent
    pub fn deposit(
        env: Env, 
        from: Address, 
        agent: Address, 
        amount: i128, 
        usdc: Address
    ) {
        // Require authorization from the sender
        from.require_auth();
        
        // Validate amount is positive
        if amount <= 0 {
            panic!("Amount must be positive");
        }
        
        // Transfer USDC from sender to contract
        let client = token::Client::new(&env, &usdc);
        client.transfer(&from, &env.current_contract_address(), &amount);
        
        // Store escrow data
        let escrow = Escrow {
            from: from.clone(),
            amount,
            created_at: env.ledger().timestamp(),
            released: false,
        };
        
        env.storage().instance().set(&agent, &escrow);
        
        // Emit event
        env.events().publish(
            (Symbol::new(&env, "deposit"), from, agent),
            amount,
        );
    }
    
    // Release escrowed funds to the agent
    pub fn release(env: Env, agent: Address, usdc: Address) {
        // Require authorization from the agent
        agent.require_auth();
        
        // Get escrow data
        let escrow: Escrow = env.storage().instance().get(&agent)
            .expect("No escrow found for this agent");
        
        // Ensure not already released
        if escrow.released {
            panic!("Escrow already released");
        }
        
        // Mark as released
        let mut updated_escrow = escrow.clone();
        updated_escrow.released = true;
        env.storage().instance().set(&agent, &updated_escrow);
        
        // Transfer funds to agent
        let client = token::Client::new(&env, &usdc);
        client.transfer(
            &env.current_contract_address(), 
            &agent, 
            &escrow.amount
        );
        
        // Emit event
        env.events().publish(
            (Symbol::new(&env, "release"), agent),
            escrow.amount,
        );
    }
    
    // Refund escrow back to the original sender (with time lock)
    pub fn refund(env: Env, agent: Address, usdc: Address) {
        // Get escrow data
        let escrow: Escrow = env.storage().instance().get(&agent)
            .expect("No escrow found for this agent");
        
        // Require authorization from original sender
        escrow.from.require_auth();
        
        // Check time lock (24 hours = 86400 seconds)
        let current_time = env.ledger().timestamp();
        let lock_period: u64 = 86400;
        
        if current_time < escrow.created_at + lock_period {
            panic!("Escrow is still locked");
        }
        
        // Ensure not already released
        if escrow.released {
            panic!("Escrow already released");
        }
        
        // Mark as released
        let mut updated_escrow = escrow.clone();
        updated_escrow.released = true;
        env.storage().instance().set(&agent, &updated_escrow);
        
        // Refund to original sender
        let client = token::Client::new(&env, &usdc);
        client.transfer(
            &env.current_contract_address(), 
            &escrow.from, 
            &escrow.amount
        );
        
        // Emit event
        env.events().publish(
            (Symbol::new(&env, "refund"), agent, escrow.from),
            escrow.amount,
        );
    }
    
    // Get escrow details
    pub fn get_escrow(env: Env, agent: Address) -> Option<Escrow> {
        env.storage().instance().get(&agent)
    }
    
    // Check if escrow is released
    pub fn is_released(env: Env, agent: Address) -> bool {
        let escrow: Option<Escrow> = env.storage().instance().get(&agent);
        match escrow {
            Some(e) => e.released,
            None => true, // No escrow means "released" in a sense
        }
    }
}
