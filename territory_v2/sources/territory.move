module territory::territory {
    use std::signer;
    use std::vector;
    
    const E_ALREADY_OWNED: u64 = 1;
    const E_INVALID_COORD: u64 = 2;
    
    const MAP_SIZE: u64 = 10;
    
    struct Cell has store {
        owner: address,
        captured_at: u64,
    }
    
    struct TerritoryMap has key {
        cells: vector<vector<Cell>>,
    }
    
    fun init_module(account: &signer) {
        let cells = vector::empty();
        let i = 0;
        while (i < MAP_SIZE) {
            let row = vector::empty();
            let j = 0;
            while (j < MAP_SIZE) {
                let cell = Cell {
                    owner: @0x0,
                    captured_at: 0,
                };
                vector::push_back(&mut row, cell);
                j = j + 1;
            };
            vector::push_back(&mut cells, row);
            i = i + 1;
        };
        
        move_to(account, TerritoryMap { cells });
    }
    
    public entry fun capture(account: &signer, x: u64, y: u64) acquires TerritoryMap {
        assert!(x < MAP_SIZE && y < MAP_SIZE, E_INVALID_COORD);
        
        let map = borrow_global_mut<TerritoryMap>(@territory);
        let row = vector::borrow_mut(&mut map.cells, y);
        let cell = vector::borrow_mut(row, x);
        
        let owner_addr = signer::address_of(account);
        assert!(cell.owner != owner_addr, E_ALREADY_OWNED);
        
        cell.owner = owner_addr;
        cell.captured_at = 0;
    }
    
    #[view]
    public fun get_cell(x: u64, y: u64): (address, u64) acquires TerritoryMap {
        let map = borrow_global<TerritoryMap>(@territory);
        let row = vector::borrow(&map.cells, y);
        let cell = vector::borrow(row, x);
        (cell.owner, cell.captured_at)
    }
    
    #[view]
    public fun map_size(): u64 {
        MAP_SIZE
    }
}
