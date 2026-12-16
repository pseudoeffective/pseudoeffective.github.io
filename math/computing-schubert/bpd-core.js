/* bpd-core.js — the combinatorics of bumpless pipe dreams, lifted unchanged from
   David Anderson's tools:
     bpd-viz  (https://people.math.osu.edu/anderson.2804/bpd-viz/bpd-viz.html):
              tiles, Rothe BPD, complement, words and permutations, droops and K-droops;
     bpd-markov (https://people.math.osu.edu/anderson.2804/bpd-markov/bpd-markov.html):
              the 2x2 local moves of the Markov chain, and the strict permutation reader
              (null when the BPD is not reduced).
   Only the DOM-free parts are copied; they are wrapped here and exported as window.BPD.
   Tiles: 0 blank, 1 cross, 2 r-elbow, 3 j-elbow, 4 vertical, 5 horizontal. */
(function () {
'use strict';
// ===================================================================== from bpd-viz

        // Tile type constants
        const BLANK = 0;      // □ (empty box)
        const CROSS = 1;      // ┼ (cross/plus)
        const R_ELBOW = 2;    // ╭ (upper-left elbow, routes from right to bottom)
        const J_ELBOW = 3;    // ╯ (lower-right elbow, routes from left to top)
        const VERTICAL = 4;   // │ (vertical pipe)
        const HORIZONTAL = 5; // ─ (horizontal pipe)

        // Integer to symbol mapping (for tooltips/debugging)
        const INT_TO_SYMBOL = [
            "\u25A1 ", // □  - BLANK
            "\u253C\u2500", // ┼─ - CROSS
            "\u256D\u2500", // ╭─ - R_ELBOW
            "\u256F ", // ╯  - J_ELBOW
            "\u2502 ", // │  - VERTICAL
            "\u2500\u2500" // ── - HORIZONTAL
        ];

         // Mapping for the complement operation
        const COMPLEMENT_MAP = {
            [BLANK]: CROSS,        // Blank <-> Cross
            [CROSS]: BLANK,
            [VERTICAL]: HORIZONTAL, // Vertical <-> Horizontal
            [HORIZONTAL]: VERTICAL,
            [R_ELBOW]: J_ELBOW,    // R-elbow <-> J-elbow
            [J_ELBOW]: R_ELBOW
        };

        // Mapping for antidiagonal reflection of tiles
        const ANTIDIAGONAL_REFLECTION_MAP = {
            [BLANK]: BLANK,           // Blank -> Blank
            [CROSS]: CROSS,           // Cross -> Cross
            [R_ELBOW]: J_ELBOW,       // R-elbow (╭─) -> J-elbow (╯)
            [J_ELBOW]: R_ELBOW,       // J-elbow (╯) -> R-elbow (╭─)
            [VERTICAL]: HORIZONTAL,   // Vertical (|) -> Horizontal (-)
            [HORIZONTAL]: VERTICAL    // Horizontal (-) -> Vertical (|)
        };

        // Mapping for tile reflection upon transposition (same as antidiagonal for these tiles)
        const TRANSPOSE_MAP = {
            [BLANK]: BLANK,           // Blank -> Blank
            [CROSS]: CROSS,           // Cross -> Cross
            [R_ELBOW]: J_ELBOW,       // R-elbow (╭─) -> J-elbow (╯)
            [J_ELBOW]: R_ELBOW,       // J-elbow (╯) -> R-elbow (╭─)
            [VERTICAL]: HORIZONTAL,   // Vertical (|) -> Horizontal (-)
            [HORIZONTAL]: VERTICAL    // Horizontal (-) -> Vertical (|)
        };


        //=====================================================================
        // 2. BPD Construction
        //=====================================================================

        /**
         * Generates the Rothe BPD matrix for a given permutation.
         * Based on the provided Julia Rothe function logic.
         * @param {number[]} w - The permutation (1-indexed).
         * @returns {number[][]|null} - The BPD matrix (integer representation), or null if input is invalid.
         */
        function generateRotheBPDMatrix(w) {
            if (!w || w.length === 0) {
                return null;
            }

            const n = w.length;

            const r = Array(n).fill(0).map(() => Array(n).fill(0)); // Initialize n x n matrix with 0s

            // First row
            for (let j = 0; j < n; j++) { // j is 0-indexed column index
                // Julia code uses j+m-1 < w[1], j+m-1 == w[1], else
                // With 0-indexed j and 1-indexed w, this is (j+1) < w[0], (j+1) == w[0]
                if ((j + 1) < w[0]) { // w[0] is the first element of 1-indexed permutation
                    r[0][j] = BLANK;
                } else if ((j + 1) === w[0]) {
                    r[0][j] = R_ELBOW;
                } else {
                    r[0][j] = HORIZONTAL;
                }
            }

            // Remaining rows
            for (let i = 1; i < n; i++) { // i is 0-indexed row index
                for (let j = 0; j < n; j++) { // j is 0-indexed column index
                     // Julia code uses j+m-1 < w[i], j+m-1 == w[i], else
                     // With 0-indexed j and i, and 1-indexed w, this is (j+1) < w[i], (j+1) == w[i]
                    if ((j + 1) < w[i]) { // w[i] is the (i+1)-th element of 1-indexed permutation
                        const prevTile = r[i - 1][j];
                        if (prevTile === R_ELBOW || prevTile === VERTICAL || prevTile === CROSS) {
                            r[i][j] = VERTICAL;
                        } else {
                            r[i][j] = BLANK;
                        }
                    } else if ((j + 1) === w[i]) {
                        r[i][j] = R_ELBOW;
                    } else {
                        const prevTile = r[i - 1][j];
                        if (prevTile === VERTICAL || prevTile === R_ELBOW || prevTile === CROSS) {
                            r[i][j] = CROSS;
                        } else {
                            r[i][j] = HORIZONTAL;
                        }
                    }
                }
            }

            return r;
        }

        //=====================================================================
        // 3. Tile Transformations
        //=====================================================================

        /**
         * Applies the complement operation to a BPD matrix.
         * @param {number[][]} bpdMatrix - The BPD matrix to complement.
         * @returns {number[][]} - The new complemented BPD matrix.
         */
        function complementBPDMatrix(bpdMatrix) {
            if (!bpdMatrix) return null;

            const n = bpdMatrix.length;
            const complementedMatrix = Array(n).fill(0).map(() => Array(n).fill(0));

            for (let i = 0; i < n; i++) {
                for (let j = 0; j < n; j++) {
                    const originalTile = bpdMatrix[i][j];
                    // Use the COMPLEMENT_MAP to get the complemented tile value
                    complementedMatrix[i][j] = COMPLEMENT_MAP[originalTile];
                }
            }
            return complementedMatrix;
        }

        /**
         * Reflects a BPD matrix along its antidiagonal.
         * @param {number[][]} bpdMatrix - The BPD matrix to reflect.
         * @returns {number[][]} - The new antidiagonal reflected BPD matrix.
         */
        function reflectAntidiagonal(bpdMatrix) {
             if (!bpdMatrix) return null;

             const n = bpdMatrix.length;
             const reflectedMatrix = Array(n).fill(0).map(() => Array(n).fill(0));

             for (let i = 0; i < n; i++) {
                 for (let j = 0; j < n; j++) {
                     const originalTile = bpdMatrix[i][j];
                     // The antidiagonal reflection swaps indices (i, j) with (n-1-j, n-1-i)
                     // and applies the tile reflection mapping.
                     reflectedMatrix[n - 1 - j][n - 1 - i] = ANTIDIAGONAL_REFLECTION_MAP[originalTile];
                 }
             }
             return reflectedMatrix;
        }

        /**
         * Transposes a BPD matrix and applies the tile reflection mapping for transposition.
         * Note: For the 6-vertex model tiles used here, transposition and antidiagonal reflection
         * involve the same tile transformations (vertical <-> horizontal, r-elbow <-> j-elbow).
         * The difference is in the index swapping (transpose: (i,j) -> (j,i), antidiagonal: (i,j) -> (n-1-j, n-1-i)).
         * This function is kept for clarity if a pure transpose (without antidiagonal index swap) is needed elsewhere.
         * @param {number[][]} bpdMatrix - The BPD matrix to transpose.
         * @returns {number[][]} - The new transposed BPD matrix.
         */
        function transposeMatrix(bpdMatrix) {
             if (!bpdMatrix) return null;

             const n = bpdMatrix.length;
             const transposedMatrix = Array(n).fill(0).map(() => Array(n).fill(0));

             for (let i = 0; i < n; i++) {
                 for (let j = 0; j < n; j++) {
                     const originalTile = bpdMatrix[i][j];
                     // Transposition swaps indices (i, j) with (j, i)
                     // and applies the tile reflection mapping for transposition.
                     transposedMatrix[j][i] = TRANSPOSE_MAP[originalTile];
                 }
             }
             return transposedMatrix;
        }

//=====================================================================
        // 4. Words and Permutations
        //=====================================================================

        /**
         * Calculates the value k for a cross tile at (i, j) in a BPD matrix.
         * @param {number[][]} bpdMatrix - The BPD matrix (0-indexed).
         * @param {number} i - Row index (0-indexed).
         * @param {number} j - Column index (0-indexed).
         * @returns {number|null} - The calculated k value (1-indexed), or null if the tile is not a cross.
         */
        function get_sk_from_cross(bpdMatrix, i, j) {
            // Check if the tile at (i, j) is a cross
            if (bpdMatrix[i][j] !== CROSS) {
                return null;
            }

            let k = 1;
            // Iterate diagonally upwards and to the left from (i, j)
            // Julia uses 1-based indexing, so min(i, j) - 1 in Julia corresponds to iterating
            // from s = 1 up to min(i+1, j+1) - 1 - 1 = min(i, j) - 1 in 0-indexed JS.
            // The loop condition s in 1:min(i,j)-1 in Julia means s goes from 1 up to min(i,j)-1.
            // In 0-indexed JS, this corresponds to checking cells (i-s, j-s) for s from 1 up to min(i, j).
            for (let s = 1; s <= Math.min(i, j); s++) {
                const tile = bpdMatrix[i - s][j - s];
                if (tile === R_ELBOW || tile === J_ELBOW || tile === VERTICAL || tile === HORIZONTAL) {
                    k += 1;
                } else if (tile === CROSS) {
                    k += 2;
                }
            }
            return k; // k is 1-indexed
        }

        /**
         * Extracts the "word" from a BPD matrix.
         * @param {number[][]} bpdMatrix - The BPD matrix (0-indexed).
         * @returns {number[]} - The word as an array of k values (1-indexed).
         */
        function bpd2word(bpdMatrix) {
            const n = bpdMatrix.length;
            const word = [];

            // Iterate through diagonals from left to right (s from -n+1 to 0)
            for (let s = 1-n; s < 1; s++) {
                // Iterate along diagonals from SE to NW, starting from the antidiagonal
                // In 0-indexed JS, this corresponds to i from n-1 down to (n+1-(j+1)) - 1 = n-j-1.
                // So, i goes from n-1 down to n-j-1.
                for (let t = 0; t < (s + n); t++) {
                    // Ensure cell is within bounds (especially for small j)
                    // if (i >= 0 && i < n && j >= 0 && j < n) {
                         const k = get_sk_from_cross(bpdMatrix, n-t-1, n+s-t-1);
                         if (k !== null) {
                             word.push(k);
                         }
                    //}
                }
            }
            // Iterate through diagonals from left to right (s from 1 to n-1)
            for (let s = 1; s < n; s++) {
                // Iterate along diagonals from SE to NW, starting from the antidiagonal
                // In 0-indexed JS, this corresponds to i from n-1 down to (n+1-(j+1)) - 1 = n-j-1.
                // So, i goes from n-1 down to n-j-1.
                for (let t = 0; t < (n-s); t++) {
                    // Ensure cell is within bounds (especially for small j)
                    // if (i >= 0 && i < n && j >= 0 && j < n) {
                         const k = get_sk_from_cross(bpdMatrix, n-s-t-1, n-t-1);
                         if (k !== null) {
                             word.push(k);
                         }
                    //}
                }
            }
            return word; // Word elements are 1-indexed k values
        }

        /**
         * Creates a mapping from box positions to their associated cross k values.
         * Boxes and crosses in each diagonal are paired in reverse order:
         * first (NW-most) box pairs with last (SE-most) cross, etc.
         * @param {number[][]} bpdMatrix - The BPD matrix (0-indexed).
         * @returns {Map} - Map with keys as "i,j" strings and values as k values.
         */
        function getBoxToKMapping(bpdMatrix) {
            const n = bpdMatrix.length;
            const boxToK = new Map();

            // Helper function to process one diagonal
            // Boxes and crosses pair like parentheses: ( ( ) ) ( )
            function processDiagonal(cells) {
                const boxStack = []; // Stack of unmatched boxes

                // Process cells in SE to NW order
                for (const {i, j} of cells) {
                    if (bpdMatrix[i][j] === BLANK) {
                        // Box acts like opening paren - push to stack
                        boxStack.push({i, j});
                    } else if (bpdMatrix[i][j] === CROSS) {
                        // Cross acts like closing paren - match with most recent unmatched box
                        if (boxStack.length > 0) {
                            const box = boxStack.pop();
                            const k = get_sk_from_cross(bpdMatrix, i, j);
                            if (k !== null) {
                                boxToK.set(`${box.i},${box.j}`, k);
                            }
                        }
                    }
                }
            }

            // Iterate through diagonals from left to right (s from -n+1 to 0)
            // Process cells in SE to NW order (same as bpd2word)
            for (let s = 1-n; s < 1; s++) {
                const cells = [];
                for (let t = 0; t < (s + n); t++) {
                    const i = n - t - 1;
                    const j = n + s - t - 1;
                    cells.push({i, j});
                }
                // Reverse to get SE to NW order for parentheses matching
                cells.reverse();
                processDiagonal(cells);
            }

            // Iterate through diagonals from left to right (s from 1 to n-1)
            for (let s = 1; s < n; s++) {
                const cells = [];
                for (let t = 0; t < (n - s); t++) {
                    const i = n - s - t - 1;
                    const j = n - t - 1;
                    cells.push({i, j});
                }
                // Reverse to get SE to NW order for parentheses matching
                cells.reverse();
                processDiagonal(cells);
            }

            return boxToK;
        }

        /**
         * Converts a word (sequence of k values) into a permutation.
         * @param {number[]} word - The word as an array of k values (1-indexed).
         * @returns {number[]} - The resulting permutation (1-indexed).
         */
        function word2perm(word,n) {

            // Initialize permutation as [1, 2, ..., n] (1-indexed)
            let ww = Array.from({ length: n }, (_, idx) => idx + 1);

            // Apply the swaps based on the word
            // Julia loop is i=1:length(wrd), k=wrd[i]. Indices are 1-based.
            // In 0-indexed JS, loop from i=0 to word.length-1, k=word[i].
            // Accessing ww[k] and ww[k+1] in Julia (1-indexed) corresponds to
            // ww[k-1] and ww[k] in 0-indexed JS.
            for (let i = 0; i < word.length; i++) {
                const k = word[i]; // k is 1-indexed from the word
                // Check bounds for accessing ww array
                if (k >= 1 && k < n) { // Need k and k+1 from 1-indexed perspective
                    // Julia: if ww[k] < ww[k+1]
                    if (ww[k - 1] < ww[k]) {
                        // Julia swap: vcat( ww[1:k-1], ww[k+1], ww[k], ww[k+2:n] )
                        // In JS, this is swapping elements at 0-indexed positions k-1 and k
                        const temp = ww[k - 1];
                        ww[k - 1] = ww[k];
                        ww[k] = temp;
                    }
                } else {
                    console.warn(`word2perm: Skipping invalid k value ${k} for permutation size ${n}.`);
                }
            }

            return ww; // Permutation is 1-indexed
        }


        /**
         * Extracts the permutation from a BPD matrix using the word-based method.
         * @param {number[][]} bpdMatrix - The BPD matrix (0-indexed).
         * @returns {number[]} - The resulting permutation (1-indexed).
         */
        function bpd2perm(bpdMatrix) {
            const n = bpdMatrix.length;
            const word = bpd2word(bpdMatrix);
            return word2perm(word,n);
        }


         /**
         * Gets the permutation from the BPD matrix using the word-based method.
         * @param {number[][]} matrix - The BPD matrix.
         * @returns {number[]|null} - The permutation (1-indexed).
         */
        function getPermutationEastToSouth(matrix) {
             if (!matrix || matrix.length === 0) return [];
             // Use the new word-based function to get the permutation
             return bpd2perm(matrix);
        }

         /**
         * Gets the permutation of complementary BPD.
         * This is done by reflecting the BPD along the antidiagonal and
         * then extracting the word of the reflected BPD.
         * @param {number[][]} matrix - The BPD matrix.
         * @returns {number[]|null} - The permutation (1-indexed), or null if tracing fails.
         */
        function getPermutationNorthToWest(matrix) {
             if (!matrix || matrix.length === 0) return [];

             // Reflect the matrix along the antidiagonal
             const reflectedMatrix = reflectAntidiagonal(matrix);

             // Get the East-to-South permutation of the reflected matrix
             // This corresponds to the North-to-West permutation of the original matrix
             // Use the (now word-based) getPermutationEastToSouth on the reflected matrix.
             return getPermutationEastToSouth(reflectedMatrix);
        }


        //=====================================================================
        // 5. Droop/Undroop Logic
        //=====================================================================

         /**
         * Checks if a droop move is possible for the rectangle defined by (i1, j1) and (i2, j2).
         * Based on the Julia can_droop function.
         * @param {number[][]} bpdMatrix - The current BPD matrix.
         * @param {number} i1 - Row index of the top-left corner (0-indexed).
         * @param {number} j1 - Column index of the top-left corner (0-indexed).
         * @param {number} i2 - Row index of the bottom-right corner (0-indexed).
         * @param {number} j2 - Column index of the bottom-right corner (0-indexed).
         * @returns {boolean} - True if the droop is possible, false otherwise.
         */
        function canDroop(bpdMatrix, i1, j1, i2, j2) {
            const n = bpdMatrix.length;

            // Check rectangle bounds
            if (i2 < i1 + 1 || j2 < j1 + 1) {
                return false;
            }
             // Check if corners are within bounds
            if (i1 < 0 || i1 >= n || j1 < 0 || j1 >= n || i2 < 0 || i2 >= n || j2 < 0 || j2 >= n) {
                return false;
            }


            // Check NW and SE corners
            if (bpdMatrix[i1][j1] !== R_ELBOW || bpdMatrix[i2][j2] !== BLANK) {
                return false;
            }

            // Check N and S borders (excluding corners)
            for (let j = j1 + 1; j < j2; j++) {
                if (bpdMatrix[i1][j] === R_ELBOW || bpdMatrix[i1][j] === J_ELBOW ||
                    bpdMatrix[i2][j] === R_ELBOW || bpdMatrix[i2][j] === J_ELBOW) {
                    return false;
                }
            }

            // Check W and E borders (excluding corners)
            for (let i = i1 + 1; i < i2; i++) {
                if (bpdMatrix[i][j1] === R_ELBOW || bpdMatrix[i][j1] === J_ELBOW ||
                    bpdMatrix[i][j2] === R_ELBOW || bpdMatrix[i][j2] === J_ELBOW) {
                    return false;
                }
            }

            // Check inside of rectangle
            for (let i = i1 + 1; i < i2; i++) {
                for (let j = j1 + 1; j < j2; j++) {
                    if (bpdMatrix[i][j] === R_ELBOW || bpdMatrix[i][j] === J_ELBOW) {
                        return false;
                    }
                }
            }

            return true;
        }

         /**
         * Applies a droop move to the BPD matrix for the rectangle defined by (i1, j1) and (i2, j2).
         * Based on the Julia droop function. Returns a new matrix.
         * @param {number[][]} bpdMatrix - The current BPD matrix.
         * @param {number} i1 - Row index of the top-left corner (0-indexed).
         * @param {number} j1 - Column index of the top-left corner (0-indexed).
         * @param {number} i2 - Row index of the bottom-right corner (0-indexed).
         * @param {number} j2 - Column index of the bottom-right corner (0-indexed).
         * @returns {number[][]} - The new BPD matrix after the droop.
         */
        function applyDroop(bpdMatrix, i1, j1, i2, j2) {
            const n = bpdMatrix.length;
            const bpd2 = bpdMatrix.map(row => [...row]); // Deep copy the matrix

            // set corners of rectangle
            bpd2[i1][j1] = BLANK; // NW corner becomes blank
            bpd2[i2][j2] = J_ELBOW; // SE corner becomes j-elbow

            // Adjust NE and SW corners based on their current state
            if (bpd2[i1][j2] === HORIZONTAL) { // NE corner
                bpd2[i1][j2] = R_ELBOW; // horizontal becomes r-elbow
            } else if (bpd2[i1][j2] === J_ELBOW) {
                 bpd2[i1][j2] = VERTICAL; // j-elbow becomes vertical
            }

            if (bpd2[i2][j1] === VERTICAL) { // SW corner
                bpd2[i2][j1] = R_ELBOW; // vertical becomes r-elbow
            } else if (bpd2[i2][j1] === J_ELBOW) {
                 bpd2[i2][j1] = HORIZONTAL; // j-elbow becomes horizontal
            }


            // set west edge (excluding corners)
            for (let i = i1 + 1; i < i2; i++) {
                if (bpd2[i][j1] === VERTICAL) {
                    bpd2[i][j1] = BLANK; // vertical becomes blank
                } else if (bpd2[i][j1] === CROSS) {
                    bpd2[i][j1] = HORIZONTAL; // cross becomes horizontal
                }
            }

            // set north edge (excluding corners)
            for (let j = j1 + 1; j < j2; j++) {
                if (bpd2[i1][j] === HORIZONTAL) {
                    bpd2[i1][j] = BLANK; // horizontal becomes blank
                } else if (bpd2[i1][j] === CROSS) {
                    bpd2[i1][j] = VERTICAL; // cross becomes vertical
                }
            }

            // set east edge (excluding corners)
            for (let i = i1 + 1; i < i2; i++) {
                if (bpd2[i][j2] === BLANK) {
                    bpd2[i][j2] = VERTICAL; // blank becomes vertical
                } else if (bpd2[i][j2] === HORIZONTAL) {
                    bpd2[i][j2] = CROSS; // horizontal becomes cross
                }
            }

            // set south edge (excluding corners)
            for (let j = j1 + 1; j < j2; j++) {
                if (bpd2[i2][j] === BLANK) {
                    bpd2[i2][j] = HORIZONTAL; // blank becomes horizontal
                } else if (bpd2[i2][j] === VERTICAL) {
                    bpd2[i2][j] = CROSS; // vertical becomes cross
                }
            }
            // Interior tiles are invariant under standard droop, so no changes needed here.

            return bpd2;
        }

         /**
         * Checks if an undroop move is possible for the rectangle defined by (i1, j1) and (i2, j2).
         * This is the inverse of canDroop, checking if the current matrix state
         * could be the result of a valid droop on a rectangle from (i1, j1) to (i2, j2).
         * @param {number[][]} bpdMatrix - The current BPD matrix.
         * @param {number} i1 - Row index of the top-left corner (0-indexed).
         * @param {number} j1 - Column index of the top-left corner (0-indexed).
         * @param {number} i2 - Row index of the bottom-right corner (0-indexed).
         * @param {number} j2 - Column index of the bottom-right corner (0-indexed).
         * @returns {boolean} - True if the undroop is possible, false otherwise.
         */
        function canUndroop(bpdMatrix, i1, j1, i2, j2) {
             const n = bpdMatrix.length;

            // Check rectangle bounds
            if (i2 < i1 + 1 || j2 < j1 + 1) {
                return false;
            }
             // Check if corners are within bounds
            if (i1 < 0 || i1 >= n || j1 < 0 || j1 >= n || i2 < 0 || i2 >= n || j2 < 0 || j2 >= n) {
                return false;
            }

            // Check NW and SE corners (inverse of droop conditions)
            // For undroop, NW must be Blank (O) and SE must be J-elbow (%)
            if (bpdMatrix[i1][j1] !== BLANK || bpdMatrix[i2][j2] !== J_ELBOW) {
                return false;
            }

            // Check NE and SW corners (inverse of droop border changes)
            // After a droop, NE was '-' or '%', becomes '/' or '|'
            // After a droop, SW was '|' or '%', becomes '/' or '-'
            // So for undroop, NE must be '/' or '|'
            // And SW must be '/' or '-'
             if ( (bpdMatrix[i1][j2] !== R_ELBOW && bpdMatrix[i1][j2] !== VERTICAL) ||
                  (bpdMatrix[i2][j1] !== R_ELBOW && bpdMatrix[i2][j1] !== HORIZONTAL) ) {
                 return false;
             }


            // Check borders (inverse of droop border changes)
            // North border (i1, j) for j1 < j < j2: was '-' or '+', becomes 'O' or '|' after droop.
            // For undroop, must be 'O' or '|'.
            for (let j = j1 + 1; j < j2; j++) {
                 const tile = bpdMatrix[i1][j];
                 if (tile !== BLANK && tile !== VERTICAL) {
                      return false;
                 }
            }

            // South border (i2, j) for j1 < j < j2: was 'O' or '|', becomes '-' or '+' after droop.
            // For undroop, must be '-' or '+'.
             for (let j = j1 + 1; j < j2; j++) {
                 const tile = bpdMatrix[i2][j];
                 if (tile !== HORIZONTAL && tile !== CROSS) {
                     return false;
                 }
            }

            // West border (i, j1) for i1 < i < i2: was '|' or '+', becomes 'O' or '-' after droop.
            // For undroop, must be 'O' or '-'.
             for (let i = i1 + 1; i < i2; i++) {
                 const tile = bpdMatrix[i][j1];
                 if (tile !== BLANK && tile !== HORIZONTAL) {
                     return false;
                 }
            }

            // East border (i, j2) for i1 < i < i2: was 'O' or '|', becomes '-' or '+'. For undroop, must be '|' or '+'.
             for (let i = i1 + 1; i < i2; i++) {
                 const tile = bpdMatrix[i][j2];
                 if (tile !== VERTICAL && tile !== CROSS) {
                     return false;
                 }
            }


            // Check inside of rectangle (droop doesn't change interior '/' or '%')
            // For undroop, interior must not be '/' or '%'.
            for (let i = i1 + 1; i < i2; i++) {
                for (let j = j1 + 1; j < j2; j++) {
                    const tile = bpdMatrix[i][j];
                    if (tile == R_ELBOW || tile == J_ELBOW) {
                        return false;
                    }
                }
            }

            return true;
        }


         /**
         * Applies an undroop move to the BPD matrix for the rectangle defined by (i1, j1) and (i2, j2).
         * This is the inverse of the droop function. Returns a new matrix.
         * Assumes canUndroop has returned true.
         * @param {number[][]} bpdMatrix - The current BPD matrix.
         * @param {number} i1 - Row index of the top-left corner (0-indexed).
         * @param {number} j1 - Column index of the top-left corner (0-indexed).
         * @param {number} i2 - Row index of the bottom-right corner (0-indexed).
         * @param {number} j2 - Column index of the bottom-right corner (0-indexed).
         * @returns {number[][]} - The new BPD matrix after the undroop.
         */
        function applyUndroop(bpdMatrix, i1, j1, i2, j2) {
            const n = bpdMatrix.length;
            const bpd2 = bpdMatrix.map(row => [...row]); // Deep copy the matrix

            // set corners of rectangle (inverse of droop)
            bpd2[i1][j1] = R_ELBOW; // NW corner becomes r-elbow
            bpd2[i2][j2] = BLANK; // SE corner becomes blank

            // Adjust NE and SW corners (inverse of droop border adjustments)
            if (bpd2[i1][j2] === R_ELBOW) { // NE corner
                bpd2[i1][j2] = HORIZONTAL; // r-elbow becomes horizontal
            } else if (bpd2[i1][j2] === VERTICAL) {
                 bpd2[i1][j2] = J_ELBOW; // vertical becomes j-elbow
            }

            if (bpd2[i2][j1] === R_ELBOW) { // SW corner
                bpd2[i2][j1] = VERTICAL; // r-elbow becomes vertical
            } else if (bpd2[i2][j1] === HORIZONTAL) {
                 bpd2[i2][j1] = J_ELBOW; // horizontal becomes j-elbow
            }

            // set west edge (excluding corners) (inverse of droop)
            for (let i = i1 + 1; i < i2; i++) {
                if (bpd2[i][j1] === BLANK) {
                    bpd2[i][j1] = VERTICAL; // blank becomes vertical
                } else if (bpd2[i][j1] === HORIZONTAL) {
                    bpd2[i][j1] = CROSS; // horizontal becomes cross
                }
            }

            // set north edge (excluding corners) (inverse of droop)
            for (let j = j1 + 1; j < j2; j++) {
                if (bpd2[i1][j] === BLANK) {
                    bpd2[i1][j] = HORIZONTAL; // blank becomes horizontal
                } else if (bpd2[i1][j] === VERTICAL) {
                    bpd2[i1][j] = CROSS; // vertical becomes cross
                }
            }

            // set east edge (excluding corners) (inverse of droop)
            for (let i = i1 + 1; i < i2; i++) {
                if (bpd2[i][j2] === VERTICAL) {
                    bpd2[i][j2] = BLANK; // vertical becomes blank
                } else if (bpd2[i][j2] === CROSS) {
                    bpd2[i][j2] = HORIZONTAL; // cross becomes horizontal
                }
            }

            // set south edge (excluding corners) (inverse of droop)
            for (let j = j1 + 1; j < j2; j++) {
                if (bpd2[i2][j] === HORIZONTAL) {
                    bpd2[i2][j] = BLANK; // horizontal becomes blank
                } else if (bpd2[i2][j] === CROSS) {
                    bpd2[i2][j] = VERTICAL; // cross becomes vertical
                }
            }
            // Interior tiles are invariant under standard droop, so no changes needed here.
            // Removed incorrect interior transformation loop.

            return bpd2;
        }

        /**
         * Checks if a K-droop move is possible for the rectangle defined by (i1, j1) and (i2, j2).
         * Based on the Julia can_Kdroop function.
         * @param {number[][]} bpdMatrix - The current BPD matrix.
         * @param {number} i1 - Row index of the top-left corner (0-indexed).
         * @param {number} j1 - Column index of the top-left corner (0-indexed).
         * @param {number} i2 - Row index of the bottom-right corner (0-indexed).
         * @param {number} j2 - Column index of the bottom-right corner (0-indexed).
         * @returns {boolean} - True if the K-droop is possible, false otherwise.
         */

/**************** FIXED canKdroop  ****************/
function canKdroop(bpdMatrix, i1, j1, i2, j2) {
  const n = bpdMatrix.length;
  // Rectangle must be at least 2×2 and inside the board
  if (i2 < i1 + 1 || j2 < j1 + 1) return false;
  if (i1 < 0 || j1 < 0 || i2 >= n || j2 >= n) return false;

  // NW must be R‑elbow ( / ),  SE must be J‑elbow ( % )
  if (bpdMatrix[i1][j1] !== R_ELBOW ||
      bpdMatrix[i2][j2] !== J_ELBOW) return false;

  // Corner pair (NE,SW) must be (cross,vertical) or (horizontal,cross)
  const ne = bpdMatrix[i1][j2];
  const sw = bpdMatrix[i2][j1];
  const okCorner = (ne === CROSS && sw === VERTICAL) ||
                   (ne === HORIZONTAL && sw === CROSS);
  if (!okCorner) return false;

  // North border: only + or –
  for (let j = j1 + 1; j < j2; j++) {
    const t = bpdMatrix[i1][j];
    if (t !== CROSS && t !== HORIZONTAL) return false;
  }
  // West border: only + or |
  for (let i = i1 + 1; i < i2; i++) {
    const t = bpdMatrix[i][j1];
    if (t !== CROSS && t !== VERTICAL) return false;
  }
  // South & East borders: forbid %, and allow at most one extra /
  let rCount = 0;
  for (let j = j1 + 1; j < j2; j++) {
    const t = bpdMatrix[i2][j];
    if (t === J_ELBOW) return false;
    if (t === R_ELBOW) rCount++;
  }
  for (let i = i1 + 1; i < i2; i++) {
    const t = bpdMatrix[i][j2];
    if (t === J_ELBOW) return false;
    if (t === R_ELBOW) rCount++;
  }
  if (rCount > 1) return false;

  // Interior must avoid / and %
  for (let i = i1 + 1; i < i2; i++) {
    for (let j = j1 + 1; j < j2; j++) {
      const t = bpdMatrix[i][j];
      if (t === R_ELBOW || t === J_ELBOW) return false;
    }
  }
  return true;
}


         /**
         * Applies a K-droop move to the BPD matrix for the rectangle defined by (i1, j1) and (i2, j2).
         * Returns a new matrix.
         * Assumes canKdroop has returned true.
         * @param {number[][]} bpdMatrix - The current BPD matrix.
         * @param {number} i1 - Row index of the top-left corner (0-indexed).
         * @param {number} j1 - Column index of the top-left corner (0-indexed).
         * @param {number} i2 - Row index of the bottom-right corner (0-indexed).
         * @param {number} j2 - Column index of the bottom-right corner (0-indexed).
         * @returns {number[][]} - The new BPD matrix after the K-droop.
         */

function applyKdroop(bpdMatrix, i1, j1, i2, j2) {
  const m = bpdMatrix.map(r => [...r]); // deep copy
  // set corners of rectangle
  m[i1][j1] = BLANK;
  m[i2][j2] = J_ELBOW;
  // NE corner
  if (m[i1][j2] === HORIZONTAL) m[i1][j2] = R_ELBOW; else
  if (m[i1][j2] === J_ELBOW ) m[i1][j2] = VERTICAL;
  // SW corner
  if (m[i2][j1] === VERTICAL) m[i2][j1] = R_ELBOW; else
  if (m[i2][j1] === J_ELBOW ) m[i2][j1] = HORIZONTAL;

  // East border
  let ii = i2;
  for (let i = i1 + 1; i < i2; i++) {
    if (m[i][j2] === BLANK)       m[i][j2] = VERTICAL;
    else if (m[i][j2] === HORIZONTAL)  m[i][j2] = CROSS; else
    if (m[i][j2] === R_ELBOW)  { m[i][j2] = CROSS; ii = i; }
  }
  // South border
  let jj = j2;
  for (let j = j1 + 1; j < j2; j++) {
    if (m[i2][j] === BLANK)      m[i2][j] = HORIZONTAL;
    else if (m[i2][j] === VERTICAL) m[i2][j] = CROSS; else
    if (m[i2][j] === R_ELBOW) { m[i2][j] = CROSS; jj = j; }
  }
  // West border
  for (let i = i1 + 1; i < Math.min(ii, i2); i++) {
    if (m[i][j1] === VERTICAL)      m[i][j1] = BLANK;
    else if (m[i][j1] === CROSS) m[i][j1] = HORIZONTAL;
  }
  // Straighten bottom pipe
  if (ii < i2) {
    m[ii][j1] = R_ELBOW;
    for (let j = j1 + 1; j < j2; j++) {
      if (m[ii][j] === BLANK)      m[ii][j] = HORIZONTAL; else
      if (m[ii][j] === VERTICAL)     m[ii][j] = CROSS;
    }
  }
  // North border
  for (let j = j1 + 1; j < Math.min(jj, j2); j++) {
    if (m[i1][j] === HORIZONTAL)      m[i1][j] = BLANK;
    else if (m[i1][j] === CROSS) m[i1][j] = VERTICAL;
  }
  // Straighten right pipe
  if (jj < j2) {
    m[i1][jj] = R_ELBOW;
    for (let i = i1 + 1; i < i2; i++) {
      if (m[i][jj] === BLANK)     m[i][jj] = VERTICAL; else
      if (m[i][jj] === HORIZONTAL)    m[i][jj] = CROSS;
    }
  }
  return m;
}



        /**
         * Checks if an unKdroop move is possible for the rectangle defined by (i1, j1) and (i2, j2).
         * This is the inverse of canKdroop.
         * @param {number[][]} bpdMatrix - The current BPD matrix.
         * @param {number} i1 - Row index of the top-left corner (0-indexed).
         * @param {number} j1 - Column index of the top-left corner (0-indexed).
         * @param {number} i2 - Row index of the bottom-right corner (0-indexed).
         * @param {number} j2 - Column index of the bottom-right corner (0-indexed).
         * @returns {boolean} - True if the unKdroop is possible, false otherwise.
         */
        function canUnKdroop(bpdMatrix, i1, j1, i2, j2) {
             const n = bpdMatrix.length;

            // Check rectangle bounds
            if (i2 < i1 + 1 || j2 < j1 + 1) {
                // console.log(`canUnKdroop: Failed bounds check. i2: ${i2}, i1: ${i1}, j2: ${j2}, j1: ${j1}`);
                return false;
            }
             // Check if corners are within bounds
            if (i1 < 0 || i1 >= n || j1 < 0 || j1 >= n || i2 < 0 || i2 >= n || j2 < 0 || j2 >= n) {
                 // console.log(`canUnKdroop: Failed boundary check. i1: ${i1}, j1: ${j1}, i2: ${i2}, j2: ${j2}, n: ${n}`);
                return false;
            }

            // Check NW and SE corners (Julia: (0, 3))
            if (bpdMatrix[i1][j1] !== BLANK || bpdMatrix[i2][j2] !== J_ELBOW) {
                 // console.log(`canUnKdroop: Failed corner check. NW: ${INT_TO_SYMBOL[bpdMatrix[i1][j1]]} (expected □), SE: ${INT_TO_SYMBOL[bpdMatrix[i2][j2]]} (expected ╯)`);
                return false;
            }

            // Check NE and SW corners (Julia: (1, 2) or (2, 1))
            const neTile = bpdMatrix[i1][j2];
            const swTile = bpdMatrix[i2][j1];
             if ( !( (neTile === CROSS && swTile === R_ELBOW) ||
                    (neTile === R_ELBOW && swTile === CROSS) ) ) {
                 // console.log(`canUnKdroop: Failed NE/SW forbidden pair check. NE: ${INT_TO_SYMBOL[neTile]}, SW: ${INT_TO_SYMBOL[swTile]}`);
                 return false;
             }


            // Check N and W borders (Julia: forbid 3, at most one 2 combined)
            let rCount = 0;
            for (let j = j1 + 1; j < j2; j++) {
                 const tile = bpdMatrix[i1][j];
                 if (tile === J_ELBOW) { // Forbid J-elbow
                      // console.log(`canUnKdroop: Failed North border check (J-elbow) at (${i1+1}, ${j+1}). Tile: ${INT_TO_SYMBOL[tile]}`);
                      return false;
                 }
                 if (tile === R_ELBOW) { // Count R-elbows
                      rCount++;
                 }
            }

             for (let i = i1 + 1; i < i2; i++) {
                 const tile = bpdMatrix[i][j1];
                 if (tile === J_ELBOW) { // Forbid J-elbow
                     // console.log(`canUnKdroop: Failed West border check (J-elbow) at (${i+1}, ${j1+1}). Tile: ${INT_TO_SYMBOL[tile]}`);
                     return false;
                 }
                 if (tile === R_ELBOW) { // Count R-elbows
                     rCount++;
                 }
            }
            if (rCount > 1) { // At most one R-elbow combined
                 // console.log(`canUnKdroop: Failed N/W border R-elbow count. Count: ${rCount}`);
                 return false;
            }


            // Check S and E borders (Julia: S in [1, 5], E in [1, 4])
             for (let j = j1 + 1; j < j2; j++) {
                 const tile = bpdMatrix[i2][j];
                 if (tile !== CROSS && tile !== HORIZONTAL) {
                     // console.log(`canUnKdroop: Failed South border check at (${i2+1}, ${j+1}). Tile: ${INT_TO_SYMBOL[tile]} (expected ┼─ or ──)`);
                     return false;
                 }
            }

             for (let i = i1 + 1; i < i2; i++) {
                 const tile = bpdMatrix[i][j2];
                 if (tile !== CROSS && tile !== VERTICAL) {
                     // console.log(`canUnKdroop: Failed East border check at (${i+1}, ${j2+1}). Tile: ${INT_TO_SYMBOL[tile]} (expected ┼─ or │)`);
                     return false;
                 }
            }


            // Check inside of rectangle (Julia: forbid 2 and 3)
             for (let i = i1 + 1; i < i2; i++) {
                for (let j = j1 + 1; j < j2; j++) {
                    const tile = bpdMatrix[i][j];
                    if (tile === R_ELBOW || tile === J_ELBOW) {
                        // console.log(`canUnKdroop: Failed interior check at (${i+1}, ${j+1}). Tile: ${INT_TO_SYMBOL[tile]} (expected not ╭─ or ╯)`);
                        return false;
                    }
                }
            }

            return true;
        }


         /**
         * Applies an unKdroop move to the BPD matrix for the rectangle defined by (i1, j1) and (i2, j2).
         * This is the inverse of the Kdroop function. Returns a new matrix.
         * Assumes canUnKdroop has returned true.
         * Based on the Julia unKdroop function.
         * @param {number[][]} bpdMatrix - The current BPD matrix.
         * @param {number} i1 - Row index of the top-left corner (0-indexed).
         * @param {number} j1 - Column index of the top-left corner (0-indexed).
         * @param {number} i2 - Row index of the bottom-right corner (0-indexed).
         * @param {number} j2 - Column index of the bottom-right corner (0-indexed).
         * @returns {number[][]} - The new BPD matrix after the unKdroop.
         */
        function applyUnKdroop(bpdMatrix, i1, j1, i2, j2) {
            const n = bpdMatrix.length;
            const m = bpdMatrix.map(row => [...row]); // Deep copy the matrix

            // 0. Locate the special border r-elbows allowed by Kdroop
            // Find the row index (0-indexed relative to i1) of the R-elbow (2) on the West border
            let ii_relative = -1;
            for (let i = 0; i < (i2 - i1 - 1); i++) {
                if (m[i1 + 1 + i][j1] === R_ELBOW) {
                    ii_relative = i;
                    break;
                }
            }
            const ii = (ii_relative !== -1) ? i1 + 1 + ii_relative : i2; // Normalize row index

            // Find the column index (0-indexed relative to j1) of the R-elbow (2) on the North border
            let jj_relative = -1;
             for (let j = 0; j < (j2 - j1 - 1); j++) {
                if (m[i1][j1 + 1 + j] === R_ELBOW) {
                    jj_relative = j;
                    break;
                }
            }
            const jj = (jj_relative !== -1) ? j1 + 1 + jj_relative : j2; // Normalize column index

            // console.log(`unKdroop: ii=${ii}, jj=${jj}`); // Debugging

            // 1. Restore the four corners (Julia logic)
            m[i1][j1] = R_ELBOW; // NW : 0 -> 2
            // NE
            if (m[i1][j2] === R_ELBOW) { // If NE was R-elbow (2)
                 m[i1][j2] = HORIZONTAL; // becomes Horizontal (5)
            } else if (m[i1][j2] === CROSS) { // If NE was Cross (1)
                 // stays Cross (1) - no change needed as it's already 1 in the copy 'm'
            }
            // SW
            if (m[i2][j1] === R_ELBOW) { // If SW was R-elbow (2)
                 m[i2][j1] = VERTICAL; // becomes Vertical (4)
            } else if (m[i2][j1] === CROSS) { // If SW was Cross (1)
                // stays Cross (1) - no change needed
            }
            // SE stays 3 (J-elbow) - no change needed as it's already 3 in the copy 'm'


            // 2. East border (inverse of: 0→4, 5→1, 2→1) (Julia logic)
            if (ii < i2) {
                // Loop from i1+1 up to ii-1 (exclusive of ii)
                for (let i = i1 + 1; i < ii; i++) {
                    const v = m[i][j2];
                    if (v === VERTICAL) { // If tile is Vertical (4)
                        m[i][j2] = BLANK; // becomes Blank (0)
                    } else if (v === CROSS) { // If tile is Cross (1)
                        m[i][j2] = HORIZONTAL; // becomes Horizontal (5)
                    }
                }
                // Handle row ii specifically
                m[ii][j2] = R_ELBOW; // Tile at (ii, j2) becomes R-elbow (2)
            }


            // 3. South border (inverse of: 0→5, 4→1, 2→1) (Julia logic)
            if (jj < j2) {
                // Loop from j1+1 up to jj-1 (exclusive of jj)
                for (let j = j1 + 1; j < jj; j++) {
                    const v = m[i2][j];
                    if (v === HORIZONTAL) { // If tile is Horizontal (5)
                        m[i2][j] = BLANK; // becomes Blank (0)
                    } else if (v === CROSS) { // If tile is Cross (1)
                        m[i2][j] = VERTICAL; // becomes Vertical (4)
                    }
                }
                // Handle col jj specifically
                m[i2][jj] = R_ELBOW; // Tile at (i2, jj) becomes R-elbow (2)
            }

            // 4. West border (inverse of: 4→0, 1→5) (Julia logic)
            for (let i = i1 + 1; i < i2; i++) { // Iterate up to i2-1 for border
                const v = m[i][j1];
                if (v === BLANK) { // If tile is Blank (0)
                    m[i][j1] = VERTICAL; // becomes Vertical (4)
                } else if (v === HORIZONTAL) { // If tile is Horizontal (5)
                    m[i][j1] = CROSS; // becomes Cross (1)
                }
            }
             // Undo the injected 2 (R-elbow) on the West border if it existed
            if (ii < i2 && ii > i1) {
                 m[ii][j1] = VERTICAL; // R-elbow (2) becomes Vertical (4)
            }


            // 5. Row ii across the rectangle (inverse of: 0→5, 4→1)
            if (ii < i2) {
                 for (let j = j1 + 1; j < j2; j++) {
                     const v = m[ii][j];
                     if (v === HORIZONTAL) { // If tile is Horizontal (5)
                         m[ii][j] = BLANK; // becomes Blank (0)
                     } else if (v === CROSS) { // If tile is Cross (1)
                          m[ii][j] = VERTICAL; // becomes Vertical (4)
                     }
                 }
            }

            // 6. North border (inverse of: 5→0, 1→4) (Julia logic)
             for (let j = j1 + 1; j < j2; j++) { // Iterate up to j2-1 for border
                 const v = m[i1][j];
                 if (v === BLANK) { // If tile is Blank (0)
                     m[i1][j] = HORIZONTAL; // becomes Horizontal (5)
                 } else if (v === VERTICAL) { // If tile is Vertical (4)
                     m[i1][j] = CROSS; // becomes Cross (1)
                 }
            }
             // Undo the injected 2 (R-elbow) on the North border if it existed
            if (jj < j2 && jj > j1) {
                 m[i1][jj] = HORIZONTAL; // R-elbow (2) becomes Horizontal (5)
            }

            // 7. Column jj down the rectangle (inverse of: 0→4, 5→1) (Julia logic)
            if (jj < j2) {
                 for (let i = i1 + 1; i < i2; i++) {
                     const v = m[i][jj];
                     if (v === VERTICAL) { // If tile is Vertical (4)
                         m[i][jj] = BLANK; // becomes Blank (0)
                     } else if (v === CROSS) { // If tile is Cross (1)
                         m[i][jj] = HORIZONTAL; // becomes Horizontal (5)
                     }
                 }
            }


            return m; // Return the modified matrix
        }



// ===================================================================== from bpd-markov
function cloneM(m){ return m.map(r=>r.slice()); }
function sizeM(m){ return [m.length, m[0].length]; }
function inBounds(m,i,j){ const [n,_]=sizeM(m); return i>=1 && j>=1 && i<n && j<n; }
function equalM(A,B){
  if(A.length!==B.length||A[0].length!==B[0].length) return false;
  for(let i=0;i<A.length;i++) for(let j=0;j<A[0].length;j++) if(A[i][j]!==B[i][j]) return false;
  return true;
}

// ---------- local moves ----------
function cross_undrip(m,i,j){
  if(!inBounds(m,i,j)) return null;
  if(m[i-1][j-1]===0 && m[i][j]===1){
    const m2=cloneM(m);
    m2[i-1][j-1]=2; m2[i][j]=2;
    m2[i-1][j] = (m[i-1][j]===4)?3:5;
    m2[i][j-1] = (m[i][j-1]===5)?3:4;
//    return isReduced(m2) ? m2 : null;
    return m2
  }
  if(m[i-1][j-1]===3 && m[i][j]===3){
    const m2=cloneM(m);
    m2[i-1][j-1]=1; m2[i][j]=0;
    m2[i-1][j] = (m[i-1][j]===4)?3:5;
    m2[i][j-1] = (m[i][j-1]===5)?3:4;
//    return isReduced(m2) ? m2 : null;
    return m2
  }
  if(m[i-1][j-1]===3 && m[i][j]===1){
    const m2=cloneM(m);
    m2[i-1][j-1]=1; m2[i][j]=2;
    m2[i-1][j] = (m[i-1][j]===4)?3:5;
    m2[i][j-1] = (m[i][j-1]===5)?3:4;
//    return isReduced(m2) ? m2 : null;
    return m2
  }
  return null;
}
function cross_drip(m,i,j){
  if(!inBounds(m,i,j)) return null;
  const nw=m[i-1][j-1], ne=m[i-1][j], sw=m[i][j-1], se=m[i][j];
  if(nw===2 && se===2){
    const m2=cloneM(m);
    m2[i-1][j-1]=0; m2[i][j]=1;
    m2[i-1][j] = (ne===3?4:2);
    m2[i][j-1] = (sw===3?5:2);
//    return isReduced(m2) ? m2 : null;
    return m2
  }
  if(nw===1 && se===0){
    const m2=cloneM(m);
    m2[i-1][j-1]=3; m2[i][j]=3;
    m2[i-1][j] = (ne===3?4:2);
    m2[i][j-1] = (sw===3?5:2);
//    return isReduced(m2) ? m2 : null;
    return m2
  }
  if(nw===1 && se===2){
    const m2=cloneM(m);
    m2[i-1][j-1]=3; m2[i][j]=1;
    m2[i-1][j] = (ne===3?4:2);
    m2[i][j-1] = (sw===3?5:2);
//    return isReduced(m2) ? m2 : null;
    return m2
  }
  return null;
}
function drip(m,i,j){
  if(!inBounds(m,i,j)) return null;
  const nw=m[i-1][j-1], ne=m[i-1][j], sw=m[i][j-1], se=m[i][j];
  if(nw===2 && se===0){
    const m2=cloneM(m);
    m2[i-1][j-1]=0; m2[i][j]=3;
    m2[i-1][j] = (ne===5?2:4);
    m2[i][j-1] = (sw===4?2:5);
    return m2;
  }
  return null;
}
function undrip(m,i,j){
  if(!inBounds(m,i,j)) return null;
  const nw=m[i-1][j-1], ne=m[i-1][j], sw=m[i][j-1], se=m[i][j];
  if(nw===0 && se===3 && (ne===2||ne===4) && (sw===2||sw===5)){
    const m2=cloneM(m);
    m2[i-1][j-1]=2; m2[i][j]=0;
    m2[i-1][j] = (ne===2?5:3);
    m2[i][j-1] = (sw===2?4:3);
    return m2;
  }
  return null;
}
function downmove(m,i,j){ return undrip(m,i,j) ?? cross_undrip(m,i,j); }
function upmove(m,i,j){   return drip(m,i,j)   ?? cross_drip(m,i,j); }


function get_sk_from_cross_m(M, i, j){
  if(M[i][j] !== 1) return null;
  let k = 1;
  for(let s=1; s<=Math.min(i,j); s++){
    const t = M[i-s][j-s];
    if(t===2 || t===3 || t===4 || t===5) k += 1;
    else if(t===1) k += 2;
  }
  return k;
}


function bpd2permStrict(M){
  const n = M.length;
  const ww = Array.from({length: n}, (_, i) => i + 1);
  
  for (let s = 1 - n; s < 1; s++) {
    for (let t = 0; t < s + n; t++) {
      const i = n - t - 1, j = n + s - t - 1;
      const k = get_sk_from_cross_m(M, i, j);
      if (k !== null) {
        if (ww[k-1] > ww[k]) return null;
        const tmp = ww[k-1]; 
        ww[k-1] = ww[k]; 
        ww[k] = tmp;
      }
    }
  }
  
  for (let s = 1; s < n; s++) {
    for (let t = 0; t < n - s; t++) {
      const i = n - s - t - 1, j = n - t - 1;
      const k = get_sk_from_cross_m(M, i, j);
      if (k !== null) {
        if (ww[k-1] > ww[k]) return null;
        const tmp = ww[k-1]; 
        ww[k-1] = ww[k]; 
        ww[k] = tmp;
      }
    }
  }
  
  return ww;
}



window.BPD = {
  BLANK, CROSS, R_ELBOW, J_ELBOW, VERTICAL, HORIZONTAL,
  rothe: generateRotheBPDMatrix, complement: complementBPDMatrix,
  bpd2word, word2perm, bpd2perm, bpd2permStrict,
  canDroop, applyDroop, canUndroop, applyUndroop,
  canKdroop, applyKdroop, canUnKdroop, applyUnKdroop,
  upmove, downmove, cloneM, equalM
};
})();
