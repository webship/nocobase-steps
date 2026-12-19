@must-fail
Feature: Assertions that must fail
  Each scenario asserts what the test site is not, at its last step. tests/check-must-fail.js runs them and checks that
  each one fails with the message of its description and a hint, so that a step that would pass anywhere is caught.
  They only read the site.

  Scenario: An account is not another
    Fails with: The session is not the "member" user's: the site knows it as "manager".
    Given I am a logged in user with the "manager" user
    Then I should be logged in as "member"

  Scenario: A wrong password is not refused with another message
    Fails with: The login was not refused with "Your account is locked"
    When I log in as "member" with the password "not-the-right-one"
    Then the login should be refused with "Your account is locked"

  Scenario: An account with one role cannot switch to another
    Fails with: The account may not switch to the roles "Admin"
    Given I am a logged in user with the "member" user
    Then I should be able to switch to the roles "Admin"

  Scenario: The role is not another
    Fails with: The session's role is "Root", not "Member".
    Given I am a logged in user with the "administrator" user
    Then my current role should be "Member"

  Scenario: A member has no settings menu
    Fails with: The top bar has no settings menu.
    Given I am a logged in user with the "member" user
    Then I should see the settings menu

  Scenario: The menu has no such page
    Fails with: The menu has no page "Invoices"; it has "Orders".
    Given I am a logged in user with the "manager" user
    Then the menu should have the page "Invoices"

  Scenario: The table does not have that many rows
    Fails with: The table shows 5 rows, not 7.
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    Then the table should show 7 rows

  Scenario: The table has no such row
    Fails with: The table shows no row with "Omega Ltd"
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    Then the table should show a row with "Omega Ltd"

  Scenario: A cell is not another value
    Fails with: The row with "Beta Foods" shows "Paid" in the column "Status", not "Shipped".
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    Then the row with "Beta Foods" should show "Shipped" in the column "Status"

  Scenario: A column does not read in another order
    Fails with: The column "Total" reads "120, 80, 300, 45, 150", not "300, 150, 120, 80, 45".
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    Then the column "Total" should read "300, 150, 120, 80, 45"

  Scenario: A member sees no "Add new"
    Fails with: The page has no button "Add new"
    Given I am a logged in user with the "member" user
    When I go to the page "Orders"
    Then I should see the button "Add new"

  Scenario: A member may not edit a row
    Fails with: The row with "Beta Foods" does not offer "Edit".
    Given I am a logged in user with the "member" user
    When I go to the page "Orders"
    Then I should see "Edit" on the row with "Beta Foods"

  Scenario: A record's details do not show another value
    Fails with: The popup does not show "Status : Shipped"
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    And I press "View" on the row with "Beta Foods"
    Then the popup should show "Status : Shipped"

  Scenario: An edit form holds the record's own values
    Fails with: The form field "Customer" contains "Alpha Shop", not "Beta Foods".
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    And I press "Edit" on the row with "Alpha Shop"
    Then the form field "Customer" should contain "Beta Foods"

  Scenario: A select has no such option
    Fails with: The field "Status" has no option "Cancelled"; it has "New", "Paid", "Shipped".
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    And I press "Edit" on the row with "Alpha Shop"
    And I choose "Cancelled" in the form field "Status"

  Scenario: No message was shown
    Fails with: The site showed no message "Saved successfully"
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    Then I should see the message "Saved successfully"

  Scenario: The collection has no such field
    Fails with: The collection "Orders" has no field "Price"
    Given I am a logged in user with the "manager" user
    Then the collection "Orders" should have the field "Price"

  Scenario: A user does not have another role
    Fails with: The user "member" has the roles "Member", not "Admin".
    Given I am a logged in user with the "administrator" user
    When I go to the users
    Then the user "member" should have the roles "Admin"

  Scenario: A role does not list an account it does not have
    Fails with: The role "Admin" does not list the user "member"
    Given I am a logged in user with the "administrator" user
    Then the role "Admin" should list the user "member"

  Scenario: The plugin manager has no such plugin
    Fails with: The plugin manager lists no plugin "Billing".
    Given I am a logged in user with the "administrator" user
    Then the plugin "Billing" should be enabled
