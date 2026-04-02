module territory::territory_v2 {
    use std::signer;
    use initia_std::table::{Self, Table};
    use initia_std::block;

    const MAP_SIZE: u64 = 10;
    const EPOCH_BLOCKS: u64 = 100;
    const POINTS_PER_CELL: u64 = 10;

    struct Cell has store, copy, drop {
        owner: address,
        captured_at: u64,
        x: u64,
        y: u64,
    }

    struct GameState has key {
        cells: Table<u64, Cell>,
        scores: Table<address, u64>,
        last_points_block: u64,
        total_cells_claimed: u64,
    }

    struct PlayerStats has key {
        cells_owned: u64,
        total_captures: u64,
        total_points: u64,
    }

    fun init_module(account: &signer) {
        let state = GameState {
            cells: table::new(),
            scores: table::new(),
            last_points_block: 0,
            total_cells_claimed: 0,
        };
        move_to(account, state);
    }

    public entry fun capture(player: &signer, x: u64, y: u64) acquires GameState, PlayerStats {
        assert!(x < MAP_SIZE && y < MAP_SIZE, 1);
        
        let player_addr = signer::address_of(player);
        let cell_id = x * MAP_SIZE + y;
        let (_, current_block) = block::get_block_info();
        
        let state = borrow_global_mut<GameState>(@territory);
        
        if (table::contains(&state.cells, cell_id)) {
            let existing_cell = table::borrow(&state.cells, cell_id);
            assert!(existing_cell.owner != player_addr, 2);
            
            if (exists<PlayerStats>(existing_cell.owner)) {
                let old_stats = borrow_global_mut<PlayerStats>(existing_cell.owner);
                if (old_stats.cells_owned > 0) {
                    old_stats.cells_owned = old_stats.cells_owned - 1;
                }
            }
        } else {
            state.total_cells_claimed = state.total_cells_claimed + 1;
        };
        
        let new_cell = Cell {
            owner: player_addr,
            captured_at: current_block,
            x: x,
            y: y,
        };
        
        if (table::contains(&state.cells, cell_id)) {
            let cell_ref = table::borrow_mut(&mut state.cells, cell_id);
            *cell_ref = new_cell;
        } else {
            table::add(&mut state.cells, cell_id, new_cell);
        };
        
        if (!exists<PlayerStats>(player_addr)) {
            move_to(player, PlayerStats {
                cells_owned: 0,
                total_captures: 0,
                total_points: 0,
            });
        };
        
        let stats = borrow_global_mut<PlayerStats>(player_addr);
        stats.cells_owned = stats.cells_owned + 1;
        stats.total_captures = stats.total_captures + 1;
        stats.total_points = stats.total_points + POINTS_PER_CELL;
        
        if (!table::contains(&state.scores, player_addr)) {
            table::add(&mut state.scores, player_addr, 0);
        };
        let player_score = table::borrow_mut(&mut state.scores, player_addr);
        *player_score = *player_score + POINTS_PER_CELL;
    }

    #[view]
    public fun get_cell(x: u64, y: u64): (address, u64, u64, u64) acquires GameState {
        assert!(x < MAP_SIZE && y < MAP_SIZE, 1);
        let cell_id = x * MAP_SIZE + y;
        let state = borrow_global<GameState>(@territory);
        
        if (table::contains(&state.cells, cell_id)) {
            let cell = table::borrow(&state.cells, cell_id);
            (cell.owner, cell.captured_at, cell.x, cell.y)
        } else {
            (@0x0, 0, 0, 0)
        }
    }

    #[view]
    public fun get_player_stats(player: address): (u64, u64, u64) acquires PlayerStats {
        if (!exists<PlayerStats>(player)) {
            return (0, 0, 0)
        };
        let stats = borrow_global<PlayerStats>(player);
        (stats.cells_owned, stats.total_captures, stats.total_points)
    }

    #[view]
    public fun map_size(): u64 {
        MAP_SIZE
    }
}
