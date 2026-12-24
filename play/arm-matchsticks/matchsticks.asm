; Reserves Register Positions      
; 	Questions:
      MOV R4, #Qname    ; R4 used for majority of the questions
      MOV R0, #playerName ; R0 is specifically for the player's name
      MOV R14, #computerName ; storing "computer"
;
; 	Misc:
      MOV R5, #return   ; Stores a return "\n"
;
; Graphics:
      MOV R10, #.Pixel33 ; The starting pixel for the graphics
      MOV R3, #0        ; R3 aids with graphics
;
; 	Outputs:
      MOV R6, #OutputName ; Saves "Player 1 is "
      MOV R13, #OutputGameOver ; Saves "Game Over"
;
;
;
;
; Ask for name
      STR R4, .WriteString ; Ask for Player's name
      STR R5, .WriteString ; Adds return
      STR R0, .ReadString ; Reads user's input
;
;
; Asks for number of matchsticks
QmatchsticksLoop:
      MOV R2, #0        ; Initialise player goes first
;
      MOV R4, #Qmatchsticks ; Saves question to R4 - "How many matchsticks (10-100)?"
      STR R4, .WriteString ; Ask for number of matchsticks
      STR R5, .WriteString ; Return
      LDR R1, .InputNum ; User's input for matchsticks - Saved to R1
;
;	  If input is less than 10 -> loop question     
      CMP R1, #10
      BLT QmatchsticksLoop
;
;	  if input is greater than 100 -> loop question
      CMP R1, #100
      BGT QmatchsticksLoop
;
; Return Outputs
;	Name: "Player 1 is <R6>"
      STR R6, .WriteString ; query
      STR R0, .WriteString ; ouput
      STR R5, .WriteString ; return
;
;	Matchsticks: "Matchsticks: <R1>"
      MOV R6, #OutputMatchsticks ; Saves output prompt
      STR R6, .WriteString ; query
      STR R1, .WriteSignedNum ; output
      STR R5, .WriteString ; return
;
      B setUpSticks     ; Display Sticks
;
;
; Loops prompts until matchsticks = 0
gameLoop:
;
      CMP R1, #1        ; If matchsticks = 1
      BEQ gameOver      ; 	game over
      CMP R1, #0        ; If matchsticks = 0
      BEQ draw          ; 	draw
;
      CMP R2, #0        ; If it's the Player's turn
      BEQ playerLoop
;
      STR R14, .WriteString ;"Player computer's turn" 
      STR R5, .WriteString ; Return
      B computerLoop
;
computerLoop:
      MOV R2, #0        ; Switch turn to Player
      LDR R12, .Random  ; Load a random number into R12
      AND R12, R12, #7  ; Mask the number to limit it between 0 and 7 (0b111 = 7)
      CMP R12, #0       ; Check if the number is 0
      BEQ adjustRandom  ; If it's 0, go to adjust it (0 is out of range)
;
; If input is greater than matchsticks remaining -> Loop
      CMP R12, R1
      BGT computerLoop
;
      SUB R1, R1, R12   ; Otherwise remove matchsticks from total
;
; Prepare the graphics
      STR R7, .ClearScreen ; Clear the screen
      MOV R3, #0        ; Reset stick counter
      MOV R10, #.Pixel33 ; Reset Pixel starting position
      B setUpSticks     ; Draw Sticks
;
adjustRandom:
      ADD R12, R12, #1  ; Adjust it by adding 1 to move into the range 1-7
;
playerLoop:
      MOV R2, #1        ; Switch turn to Computer
;
; "Player <name>, there are <num_of_matchsticks> matchsticks remaining"
      MOV R6, #OutputPlayerName
      STR R6, .WriteString ; "Player"
      STR R0, .WriteString ; "<name>"
      MOV R9, #OutputNumMatchsticksPart1
      STR R9, .WriteString ; ", there are "
      STR R1, .WriteSignedNum ; "<num_of_matchsticks>"
      MOV R9, #OutputNumMatchsticksPart2
      STR R9, .WriteString ; "matchsticks remaining"
      STR R5, .WriteString ; return
;
; "Player <name>, how many do you want to remove (1-7)?"
QremoveLoop:
      MOV R6, #OutputPlayerName
      STR R6, .WriteString ; "Player "
      STR R0, .WriteString ; "<name>"
      MOV R4, #Qremove
      STR R4, .WriteString ; ", how many do you want to remove (1-7)?"
      STR R5, .WriteString ; return
      LDR R12, .InputNum ; User's input for number of matchsticks to remove - Saved to R12
;
; If input is less than 1 -> Loop
      CMP R12, #1
      BLT QremoveLoop
;
; If input is greater than 7 -> Loop
      CMP R12, #7
      BGT QremoveLoop
;
; If input is greater than matchsticks remaining -> Loop
      CMP R12, R1
      BGT QremoveLoop
;
      SUB R1, R1, R12   ; Otherwise remove matchsticks from total
;
; Prepare the graphics
      STR R7, .ClearScreen ; Clear the screen
      MOV R3, #0        ; Reset stick counter
      MOV R10, #.Pixel33 ; Reset Pixel starting position
      B setUpSticks     ; Draw Sticks
;
gameOver:
      CMP R2, #1        ; If it's the computer's turn
      BEQ win           ; Player wins
      B lose            ; Otherwise Player loses
;
win:
      MOV R13, #OutputWin
      STR R13, .WriteString ; "You Win"
      B playAgain       ; Ask if player wants to play again
;
lose:
      MOV R13, #OutputLose
      STR R13, .WriteString ; "You Lose"
      B playAgain       ; Ask if player wants to play again
;
draw:
      MOV R13, #OutputDraw
      STR R13, .WriteString ; "It's a draw"
      B playAgain       ; Ask if player wants to play again
;
;
playAgain:
      STR R5, .WriteString ; return
      STR R5, .WriteString ; return
      MOV R4, #QplayAgain
      STR R4, .WriteString ; Play again (y/n) ?
      STR R5, .WriteString ; return
      MOV R8, #yOrN
      STR R8, .ReadString ; User's input saved to R8
      MOV R8, #yOrN
      LDRB R11, [R8]    ; convert the user's input to ASCII
;
      MOV R12, #121
      CMP R11, R12      ; If user's input is "y"
      BEQ gameReset     ; Reset game
;
      MOV R12, #110
      CMP R11, R12      ; If user's input is "n"
      BEQ endGame       ; End game
;
      B playAgain       ; Otherwise, ask again
;
;
;
gameReset:
      B QmatchsticksLoop ; Reask number of matchsticks && reset graphics
;
;
endGame:
      HALT              ; End the program if user entered 'n'
;
;
setUpSticks:
      MOV R7, #.green   ; Set colour of sticks to green
      CMP R3, R1        ; Check if total sticks reached
      BLT stick         ; no -> add stick
      B gameLoop        ; yes -> back to game loop
stick:
      STR R7, [R10]     ; Store stick at current position
      STR R7, [R10, 128] ; Store stick at bottom pixel
      ADD R3, R3, #1    ; Increment stick counter
      ADD R10, R10, #8  ; Move to next stick position
;
      CMP R3, #15       ; First Row
      BEQ nextRow
;       
      CMP R3, #30       ; Second Row
      BEQ nextRow 
;      
      CMP R3, #45       ; Third Row
      BEQ nextRow 
;      
      CMP R3, #60       ; Forth Row
      BEQ nextRow 
;     
      CMP R3, #75       ; Fifth Row
      BEQ nextRow 
;     
      CMP R3, #90       ; Sixth Row
      BEQ nextRow 
;    
      B setUpSticks     ; Otherwise, check if sticks equals total
;
nextRow:
      ADD R10, R10, #264 ; Move to next row position
      B setUpSticks
;
;
;
;
;
; Creating Variables
;	misc:
return: .asciz "\n" 
;
;	questions:
Qname: .asciz "Please enter your name"
computerName: .asciz "Computer Player's turn"
Qmatchsticks: .asciz "How many matchsticks (10-100)?"
Qremove: .asciz ", how many do you want to remove (1-7)?"
QplayAgain: .asciz "Play again (y/n) ?"
;
;	outputs:
OutputName: .asciz "Player 1 is "
OutputMatchsticks: .asciz "Matchsticks: "
OutputPlayerName: .asciz "Player "
OutputNumMatchsticksPart1: .asciz ", there are "
OutputNumMatchsticksPart2: .asciz " matchsticks remaining"
OutputGameOver: .asciz "Game Over"
OutputLose: .asciz "You Lose"
OutputWin: .asciz "You Win"
OutputDraw: .asciz "It's a draw"
;
;	variables:
      .Align 256
playerName: .BLOCK 256
yOrN: .BLOCK 256
