---- MODULE Library ----
EXTENDS FiniteSets, Naturals, TLC
\* Two browser windows submit immutable, individually validated versions with unique IDs.
\* A and B have the same name. D models a rejected input. The limit is two records.
Clients == {1,2}
Items == {"A","B","C","D","E"}
Valid == Items \ {"D"}
Name(i) == IF i = "B" THEN "A" ELSE i
VARIABLES records, ever, removed, requested, phase, active
\* Every action assigns or keeps each variable. Only Select changes requested.
vars == <<records, ever, removed, requested, phase, active>>
Init == /\ records={"A"}
        /\ ever={"A"}
        /\ removed={}
        /\ requested=[c \in Clients |-> "A"]
        /\ phase=[c \in Clients |-> "idle"]
        /\ active=[c \in Clients |-> "A"]
Select(c) ==
    /\ phase[c]="idle"
    /\ \E i \in Items:
       /\ requested'=[requested EXCEPT ![c]=i]
       /\ phase'=[phase EXCEPT ![c]=IF i \in records THEN "confirm" ELSE
                                      IF i \in Valid /\ i \notin ever THEN "add" ELSE "idle"]
    /\ UNCHANGED <<records, ever, removed, active>>
Add(c) ==
    LET i == requested[c] IN
      /\ phase[c]="add"
      /\ i \notin ever
      /\ Cardinality(records)<2
      /\ \A r \in records: Name(r)#Name(i)
      /\ records'=records \cup {i}
      /\ ever'=ever \cup {i}
      /\ phase'=[phase EXCEPT ![c]="added"]
      /\ UNCHANGED <<removed, requested, active>>
Delete(c) ==
    LET i == requested[c] IN
      /\ phase[c]="confirm"
      /\ i \in records
      /\ records'=records \ {i}
      /\ removed'=removed \cup {i}
      /\ phase'=[phase EXCEPT ![c]="idle"]
      /\ UNCHANGED <<ever, requested, active>>
\* Abort, quota or name conflict, cancel, or refresh after an unobserved commit.
Cancel(c) ==
    /\ phase'=[phase EXCEPT ![c]="idle"]
    /\ UNCHANGED <<records, ever, removed, requested, active>>
Open(c) ==
    /\ requested[c] \in records
    /\ phase[c] \in {"idle","added","confirm"}
    /\ active'=[active EXCEPT ![c]=requested[c]]
    /\ phase'=[phase EXCEPT ![c]="idle"]
    /\ UNCHANGED <<records, ever, removed, requested>>
Next == \E c \in Clients: Select(c) \/ Add(c) \/ Delete(c) \/ Cancel(c) \/ Open(c)
Resolved(c) == IF active[c] \in records THEN active[c] ELSE "default"
Safe == /\ records \subseteq Valid
        /\ Cardinality(records)<=2
        /\ records = ever \ removed
        /\ removed \subseteq ever
        /\ \A i,j \in records: (Name(i)=Name(j) => i=j)
        /\ \A c \in Clients: Resolved(c) \in records \cup {"default"}
        /\ \A c \in Clients: (active[c] \in removed => Resolved(c)="default")
====
