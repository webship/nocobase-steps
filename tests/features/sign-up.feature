@sign-up
Feature: The sign-up form and the password change refuse what they must
  As the site's owner
  I want the forms that make or change an account to refuse wrong input
  So that accounts stay as they were made

  Scenario: A taken username is refused
    When I go to the sign-up form
    And I sign up as "member" with the password "Abc.12345678" confirmed as "Abc.12345678"
    Then the sign-up should be refused with "Username already exists"

  Scenario: A confirmation that differs is refused
    When I go to the sign-up form
    And I sign up as "newcomer" with the password "Abc.12345678" confirmed as "Abc.87654321"
    Then the sign-up should be refused with "Password mismatch"

  Scenario: An empty sign-up form is refused
    When I go to the sign-up form
    And I sign up as "" with the password "" confirmed as ""
    Then the sign-up should be refused with "The field value is required"

  Scenario: A wrong old password is refused
    Given I am a logged in user with the "member" user
    When I change my password from "not-the-right-one" to "Abc.12345678" confirmed as "Abc.12345678"
    Then the password change should be refused with "The password is incorrect, please re-enter"
    And I should be logged in as "member"

  Scenario: A new password and its confirmation that differ are refused
    Given I am a logged in user with the "member" user
    When I change my password from "not-the-right-one" to "Abc.12345678" confirmed as "Abc.87654321"
    Then the password change should be refused with "Password mismatch"
