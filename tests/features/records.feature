@records
Feature: A page's table of records
  As a person who works with the site's data
  I want to find, add, edit, view and delete records on a page
  So that the data stays right

  Scenario: The table lists the orders
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    Then I should be on the page "Orders"
    And the table should show 5 rows
    And the table should count 5 records
    And the table should show a row with "Beta Foods"
    And the row with "Beta Foods" should show "Paid" in the column "Status"
    And the row with "Gamma Tools" should show "300" in the column "Total"
    And the column "Customer" should read "Alpha Shop, Beta Foods, Gamma Tools, Delta Books, Epsilon Cafe"

  Scenario: The filter narrows the table
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    And I filter the table by "Customer" with "Beta"
    Then the table should show 1 row
    And the table should show a row with "Beta Foods"
    And the table should not show a row with "Alpha Shop"
    When I reset the filter of the table
    Then the table should show 5 rows

  Scenario: A record's details
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    And I press "View" on the row with "Beta Foods"
    Then the popup should be open
    And the popup should show "Customer : Beta Foods"
    And the popup should show "Status : Paid"
    And the popup should show "Total : 80"
    When I close the popup
    Then the popup should be closed

  Scenario: A required field is refused empty
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    And I press the button "Add new"
    And I submit the form
    Then the form field "Customer" should show the error "The field value is required"
    And I should see the error message "Save failed"
    And the popup should be open
    When I close the popup
    Then the table should show 5 rows

  Scenario: A record is added, edited and deleted
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    And I press the button "Add new"
    And I fill in the form field "Customer" with "Webship test order"
    And I choose "Paid" in the form field "Status"
    And I fill in the form field "Total" with "99"
    And I submit the form
    Then I should see the success message "Saved successfully"
    And the popup should be closed
    And the table should show 6 rows
    And the row with "Webship test order" should show "Paid" in the column "Status"
    When I press "Edit" on the row with "Webship test order"
    Then the form field "Customer" should contain "Webship test order"
    And the form field "Status" should contain "Paid"
    When I fill in the form field "Customer" with "Webship test order edited"
    And I choose "Shipped" in the form field "Status"
    And I submit the form
    Then I should see the message "Saved successfully"
    And the row with "Webship test order edited" should show "Shipped" in the column "Status"
    When I press "Delete" on the row with "Webship test order edited"
    Then I should see the confirmation "Delete record" asking "Are you sure you want to delete it?"
    When I confirm
    Then I should see the message "Record deleted successfully"
    And the table should not show a row with "Webship test order edited"
    And the table should show 5 rows

  Scenario: A deletion that is cancelled deletes nothing
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    And I press "Delete" on the row with "Delta Books"
    Then I should see the confirmation "Delete record"
    When I cancel the confirmation
    Then the table should show a row with "Delta Books"
    And the table should show 5 rows

  Scenario: A member views the records and changes none
    Given I am a logged in user with the "member" user
    When I go to the page "Orders"
    Then the table should show 5 rows
    And I should see the button "Refresh"
    And I should not see the button "Add new"
    And I should not see the button "Delete"
    And I should see "View" on the row with "Beta Foods"
    And I should not see "Edit" on the row with "Beta Foods"
    And I should not see "Delete" on the row with "Beta Foods"
