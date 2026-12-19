@session
Feature: Signing in and out
  As a person with an account on the site
  I want to sign in, see who I am, switch my role and sign out
  So that I work with the rights of my role

  Scenario: A manager signs in and out
    Given I am not logged in
    When I log in with the "manager" user
    Then I should be logged in as "manager"
    And I should not see the sign-in form
    When I sign out
    Then I should not be logged in
    And I should see the sign-in form

  Scenario: An account signs in with its email address
    When I log in with the "member" user by its email address
    Then I should be logged in as "member"

  Scenario: A wrong password is refused
    When I log in as "member" with the password "not-the-right-one"
    Then the login should be refused with "The username/email or password is incorrect, please re-enter"
    And I should not be logged in
    And I should see the sign-in form

  Scenario: An empty sign-in form is refused
    When I log in as "" with the password ""
    Then the login should be refused with "Please enter your username or email"
    And I should not be logged in

  Scenario: An account with several roles switches between them
    Given I am a logged in user with the "administrator" user
    Then I should be able to switch to the roles "Root, Admin, Member"
    And my current role should be "Root"
    When I switch to the role "Member"
    Then my current role should be "Member"
    And I should not see the settings menu
    When I switch to the role "Root"
    Then my current role should be "Root"
    And I should see the settings menu

  Scenario: An account with one role has nothing to switch
    Given I am a logged in user with the "member" user
    Then I should not be able to switch roles

  Scenario: The profile shows the account's own details
    Given I am a logged in user with the "manager" user
    Then my profile should show "manager" as the "Username"
    And my profile should show "manager@example.com" as the "Email"

  Scenario: The page follows the account when another one logs in
    Given I am a logged in user with the "manager" user
    When I go to the page "Orders"
    Then I should see the settings menu
    Given I am a logged in user with the "member" user
    Then I should not see the settings menu
    And I should not see the button "Add new"
    Given I am a logged in user with the "manager" user
    Then I should see the settings menu
